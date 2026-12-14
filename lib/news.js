const cfg = require('./config');
const { findDistrict } = require('./districts');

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
    let summary = decode(tag(raw, 'description'));
    // Google News descriptions repeat the title and source; drop them when they do.
    if (summary.startsWith(title) || summary.length < 40) summary = '';
    if (!title || !/^https?:\/\//.test(link)) continue;
    items.push({ title, link, source, summary: summary.slice(0, 260), time: isNaN(date) ? null : date.toISOString() });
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
const POS = wordRx(cfg.positiveWords);
const NEG = wordRx(cfg.negativeWords);

function isPositive(item) {
  const text = item.title + ' ' + item.summary;
  return POS.test(text) && !NEG.test(text);
}
const isUp = (item) =>
  !!findDistrict(item.title) || /\b(uttar pradesh|yogi adityanath|\bup govt|\bup police|\bup board)\b/i.test(item.title);

async function fetchFeed(url, fetchImpl) {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const r = await fetchImpl(url, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (news reader)' } });
    clearTimeout(timer);
    if (!r.ok) return [];
    return parseRss(await r.text());
  } catch {
    return [];
  }
}

function dedupe(list, seen = new Set()) {
  const out = [];
  for (const it of list) {
    const k = key(it.title);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(it);
  }
  return out;
}
const newest = (a, b) => (b.time || '').localeCompare(a.time || '');

async function buildNews(fetchImpl = fetch) {
  const all = (urls) => Promise.all(urls.map((u) => fetchFeed(u, fetchImpl))).then((r) => r.flat());
  const [upRaw, natRaw, posRaw] = await Promise.all([all(cfg.upFeeds), all(cfg.nationalFeeds), all(cfg.positiveFeeds)]);

  const seen = new Set();
  const up = dedupe(upRaw.filter(isUp).sort(newest), seen).map((it) => {
    const d = findDistrict(it.title) || findDistrict(it.summary);
    return { ...it, district: d?.district || 'Uttar Pradesh', division: d?.division || 'State', positive: isPositive(it) };
  });

  const positive = dedupe(
    [...up.filter((i) => i.positive), ...posRaw.filter((i) => isUp(i) && isPositive(i))].sort(newest),
  ).map((it) => {
    const d = findDistrict(it.title);
    return { ...it, district: d?.district || 'Uttar Pradesh', division: d?.division || 'State' };
  });

  // National: leave out stories that are already in the UP list.
  const national = dedupe(natRaw.filter((i) => !isUp(i)).sort(newest), new Set(seen)).slice(0, 12);

  return { updated: new Date().toISOString(), up: up.slice(0, 200), national, positive: positive.slice(0, 24) };
}

module.exports = { buildNews, parseRss, isPositive, isUp };
