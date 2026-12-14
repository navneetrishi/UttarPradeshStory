const cfg = require('./config');
const { findDistrict, hiName, hiDivision } = require('./districts');
const { fetchGnews } = require('./gnewsapi');
const { bestImage, pool, UA } = require('./images');
const { topicOf } = require('./topics');
const { photoPicker } = require('./pexels');
const crypto = require('crypto');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decode(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENT[e.toLowerCase()] ?? m;
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
};

const attr = (s, name) => {
  const m = s.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return m ? decode(m[1]) : '';
};
const okImg = (u) => /^https:\/\//.test(u) && !/\.(svg|gif)(\?|$)/i.test(u) && !/(logo|icon|placeholder|blank|1x1)/i.test(u);

// The story's photo: media:content, media:thumbnail, an image enclosure, or the first <img> in the description.
function findImage(raw, rawDesc) {
  const found = [];
  for (const m of raw.matchAll(/<media:content\b[^>]*>/gi)) {
    if (!/medium\s*=\s*["'](video|audio)/i.test(m[0])) found.push({ url: attr(m[0], 'url'), w: +attr(m[0], 'width') || 0 });
  }
  for (const m of raw.matchAll(/<enclosure\b[^>]*>/gi)) if (/type\s*=\s*["']image/i.test(m[0])) found.push({ url: attr(m[0], 'url'), w: 0 });
  for (const m of raw.matchAll(/<media:thumbnail\b[^>]*>/gi)) found.push({ url: attr(m[0], 'url'), w: +attr(m[0], 'width') || 1 });
  const img = rawDesc.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').match(/<img\b[^>]*>/i);
  if (img) found.push({ url: attr(img[0], 'src'), w: 0 });
  const good = found.map((f) => ({ ...f, url: f.url.replace(/^http:\/\//, 'https://') })).filter((f) => okImg(f.url));
  good.sort((a, b) => b.w - a.w);
  return good[0]?.url || '';
}

// Parse an RSS feed into plain items. Google News titles end in " - Source".
function parseRss(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const raw = m[0];
    let title = decode(tag(raw, 'title'));
    let source = decode(tag(raw, 'source'));
    const cut = title.lastIndexOf(' - ');
    if (cut > 20) {
      if (!source) source = title.slice(cut + 3);
      if (title.slice(cut + 3) === source) title = title.slice(0, cut);
    }
    const link = decode(tag(raw, 'link'));
    const date = new Date(decode(tag(raw, 'pubDate')));
    const rawDesc = tag(raw, 'description');
    let summary = decode(rawDesc);
    const image = findImage(raw, rawDesc);
    // Google News descriptions repeat the title and source; drop them when they do.
    if (summary.startsWith(title) || summary.length < 40) summary = '';
    if (!title || !/^https?:\/\//.test(link)) continue;
    items.push({ title, link, source, image, summary: summary.slice(0, 260), time: isNaN(date) ? null : date.toISOString() });
  }
  return items;
}

const key = (t) => t.toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').trim().slice(0, 70);
const esc = (w) => w.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
const wordRx = (words) =>
  new RegExp(
    '\\b(?:' +
      words.map((w) => (w.endsWith('*') ? esc(w.slice(0, -1)) + '[a-z]*' : esc(w).replace(/ /g, '\\s+') + '(?:s|es|ed|d|ing)?')).join('|') +
      ')\\b',
    'i',
  );
const hiRx = (words) =>
  new RegExp(
    '(?<![\\u0900-\\u097F])(?:' +
      words.map((w) => (w.endsWith('*') ? w.slice(0, -1) + '[\\u0900-\\u097F]*' : w.replace(/ /g, '\\s+'))).join('|') +
      ')(?![\\u0900-\\u097F])',
  );
const POS_HI = hiRx(cfg.positiveWordsHi);
const NEG_HI = hiRx(cfg.negativeWordsHi);
const POS = wordRx(cfg.positiveWords);
const NEG = wordRx(cfg.negativeWords);

function isPositive(item) {
  const text = item.title + ' ' + (item.summary || '');
  if (/[\u0900-\u097F]/.test(item.title)) {
    return POS_HI.test(text) && !NEG_HI.test(text) && !NEG.test(text);
  }
  return POS.test(text) && !NEG.test(text);
}
const skip = (item) =>
  cfg.skipTitles.some((rx) => rx.test(item.title)) ||
  cfg.skipSources.some((x) => x.toLowerCase() === (item.source || '').toLowerCase());
const isUp = (item) =>
  !!item.hint || !!findDistrict(item.title) || /\b(uttar pradesh|yogi adityanath|\bup govt|\bup police|\bup board)\b/i.test(item.title) || /(उत्तर प्रदेश|यूपी|योगी)/.test(item.title);

// A feed is a URL, or { url, district } for a city feed whose stories may not name their district.
async function fetchFeed(feed, fetchImpl) {
  const url = typeof feed === 'string' ? feed : feed.url;
  const hint = typeof feed === 'string' ? null : findDistrict(feed.district);
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (news reader)' } });
    clearTimeout(timer);
    if (!r.ok) return [];
    const items = parseRss(await r.text());
    if (hint) for (const it of items) it.hint = hint;
    return items;
  } catch {
    return [];
  }
}

// Keeps the first copy of each story; if a later copy has a photo and the first doesn't, it takes that photo.
function dedupe(list, seen = new Set()) {
  const out = [];
  const byKey = new Map();
  for (const it of list) {
    const k = key(it.title);
    if (byKey.has(k)) {
      const first = byKey.get(k);
      if (!first.image && it.image) first.image = it.image;
      continue;
    }
    if (seen.has(k)) continue;
    seen.add(k);
    const copy = { ...it };
    byKey.set(k, copy);
    out.push(copy);
  }
  return out;
}

// Gives each story a sharp photo or none. For direct publisher links it also reads the article page's
// og:image (usually the full-size photo) and og:description (a short summary when the feed had none).
async function addPhotos(list, fetchImpl) {
  const pages = new Map();
  const sizes = new Map();
  const readPage = (link) => {
    if (/news\.google\.com/.test(link)) return Promise.resolve(null);
    if (!pages.has(link)) {
      pages.set(link, (async () => {
        try {
          const ctl = new AbortController();
          const timer = setTimeout(() => ctl.abort(), 3500);
          const r = await fetchImpl(link, { signal: ctl.signal, headers: { 'user-agent': UA, accept: 'text/html' } });
          clearTimeout(timer);
          if (!r.ok) return null;
          const html = (await r.text()).slice(0, 250000);
          const meta = (names) => {
            for (const n of names) {
              const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, 'i'));
              const v = m ? attr(m[0], 'content') : '';
              if (v) return v;
            }
            return '';
          };
          return { image: meta(['og:image', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']).replace(/^http:\/\//, 'https://'), w: Number(meta(['og:image:width'])) || 0, h: Number(meta(['og:image:height'])) || 0, description: meta(['og:description', 'description']) };
        } catch {
          return null;
        }
      })());
    }
    return pages.get(link);
  };
  const stats = { pages: 0, pageOk: 0, withImage: 0 };
  await pool(list, 12, async (it) => {
    const page = await readPage(it.link);
    if (!/news\.google\.com/.test(it.link)) { stats.pages++; if (page) stats.pageOk++; }
    if (page?.description && !it.summary && !page.description.startsWith(it.title)) it.summary = page.description.slice(0, 300);
    const candidates = [page?.image, it.image].filter((u) => u && okImg(u));
    const k = candidates.join(' ');
    if (!sizes.has(k)) sizes.set(k, bestImage(candidates, fetchImpl, { url: page?.image, w: page?.w, h: page?.h }));
    const best = await sizes.get(k);
    it.image = best ? best.url : '';
    it.imageW = best ? best.w : 0;
    if (best) stats.withImage++;
  });
  // Shows in Vercel's function logs: how many article pages could be read and how many stories got a sharp photo.
  console.log('photos', JSON.stringify({ stories: list.length, ...stats }));
}

const newest = (a, b) => (b.time || '').localeCompare(a.time || '');
const storyId = (link) => crypto.createHash('sha1').update(link).digest('hex').slice(0, 12);

async function buildNews(fetchImpl = fetch, lang = 'en') {
  const feeds = lang === 'hi' ? cfg.hi : cfg;
  const all = (urls) => Promise.all(urls.map((u) => fetchFeed(u, fetchImpl))).then((r) => r.flat().filter((i) => !skip(i)));
  const [upRss, natRss, posRss, api] = await Promise.all([
    all(feeds.upFeeds),
    all(feeds.nationalFeeds),
    all(feeds.positiveFeeds),
    fetchGnews(fetchImpl, undefined, undefined, lang).catch(() => ({ up: [], national: [], positive: [] })),
  ]);
  // API stories come first: they carry photos, and duplicates of them from RSS borrow those photos.
  const clean = (l) => l.filter((i) => !skip(i));
  const upRaw = [...clean(api.up), ...upRss];
  const natRaw = [...clean(api.national), ...natRss];
  const posRaw = [...clean(api.positive), ...posRss];

  const seen = new Set();
  // Merge copies across all feeds first, so a story keeps a photo from whichever feed had one.
  const pool = dedupe([...upRaw, ...posRaw, ...natRaw]);
  const photo = new Map(pool.filter((i) => i.image).map((i) => [key(i.title), i.image]));
  const withPhoto = (i) => (i.image || !photo.has(key(i.title)) ? i : { ...i, image: photo.get(key(i.title)) });
  const up = dedupe(upRaw.map(withPhoto).filter(isUp).sort(newest), seen).map((it) => {
    const d = findDistrict(it.title) || it.hint || findDistrict(it.summary);
    return { ...it, district: d?.district || 'Uttar Pradesh', division: d?.division || 'State', positive: isPositive(it) };
  });

  const positive = dedupe(
    [...up.filter((i) => i.positive), ...posRaw.map(withPhoto).filter((i) => isUp(i) && isPositive(i))].sort(newest),
  ).map((it) => {
    const d = findDistrict(it.title);
    return { ...it, district: d?.district || 'Uttar Pradesh', division: d?.division || 'State' };
  });

  // National: leave out stories that are already in the UP list.
  const national = dedupe(natRaw.map(withPhoto).filter((i) => !isUp(i)).sort(newest), new Set(seen)).slice(0, 12);

  const upOut = up.slice(0, 200);
  const posOut = positive.slice(0, 24);
  // Only stories whose photo was checked keep one; the rest show a representative photo on the page.
  const checked = [...upOut.slice(0, 80), ...posOut.slice(0, 12), ...national];
  const set = new Set(checked);
  for (const it of [...upOut, ...posOut]) if (!set.has(it)) { it.image = ''; it.imageW = 0; }
  await addPhotos(checked, fetchImpl);
  // Stories still without a photo get a free Pexels photo of their subject (police, school, trains...),
  // marked as representative. Without PEXELS_API_KEY the page uses its own representative photos.
  const pick = photoPicker(fetchImpl);
  for (const it of [...upOut, ...posOut, ...national]) {
    const tp = topicOf(it.title);
    it.topic = tp ? tp.id : '';
    if (it.image || !tp) continue;
    const ph = await pick(tp.q);
    if (ph) Object.assign(it, { image: ph.url, imageW: 1280, imageRep: true, imageCredit: ph.credit });
  }
  // Put a story with a photo at the top of good news, so the large card has a picture.
  const pi = posOut.findIndex((p) => p.image && !p.imageRep);
  if (pi > 0) posOut.unshift(...posOut.splice(pi, 1));
  // Hindi labels for districts and divisions, so the page can show them in either language.
  const label = (i) => {
    const { hint, ...rest } = i;
    rest.id = storyId(rest.link);
    return rest.district ? { ...rest, districtHi: hiName(rest.district), divisionHi: hiDivision(rest.division) } : rest;
  };
  return { updated: new Date().toISOString(), lang, up: upOut.map(label), national: national.map(label), positive: posOut.map(label) };
}

module.exports = { buildNews, parseRss, findImage, isPositive, isUp };
