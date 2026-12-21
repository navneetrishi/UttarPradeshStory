#!/usr/bin/env node
// Publishes the news desk's own articles.
//
// Drafts are JSON files in inbox/ (one article object or a list of them). Each article is written by the
// Uttar Pradesh Story desk (Claude, every 6 hours, see WRITING.md) or by an editor:
//   {
//     "section": "up" | "national",          // UP story or top national story
//     "positive": true,                       // optional: good news from UP (Achhi Khabar)
//     "district": "Varanasi",                 // UP stories: English district name (lib/districts.js); "" for statewide
//     "category": "Crime",                    // short label: Politics, Crime, Education, Farming, Weather...
//     "importance": 1-5,
//     "hi": {"headline": "...", "summary": "one sentence", "body": ["paragraph", ...]},   // 200-300 words
//     "en": {"headline": "...", "summary": "one sentence", "body": ["paragraph", ...]},   // 200-300 words
//     "photo": {"url": "https://...jpg", "credit": "", "caption": "..."},  // optional: the main photo of a source article
//                                             // (left out: the publisher takes it from the sources, scripts/photos.js)
//     "sources": [{"name": "Outlet: title", "url": "https://..."}],   // kept for fact-checking, never shown
//     "byline": "Editor name"                 // optional; default "Uttar Pradesh Story news desk"
//   }
//
// Each good draft becomes /news/<id> (a static, crawlable page), joins public/articles.json (the home page's
// list) and the sitemap. Published drafts are removed from inbox/; rejected ones are listed in
// data/publish-log.json with the reason and also removed, so a fixed copy must be sent as a new file.
// Run from the repository root: node scripts/publish.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DIVISIONS, hiName, hiDivision } = require('../lib/districts');
const { addPhotos } = require('./photos');

const ROOT = path.join(__dirname, '..');
const INBOX = path.join(ROOT, 'inbox');
const DATA = path.join(ROOT, 'data', 'articles.json');
const LOG = path.join(ROOT, 'data', 'publish-log.json');
const PUB = path.join(ROOT, 'public');
const SITE = 'https://www.uttarpradeshstory.com';
const ON_HOME = 400; // newest articles listed on the home page
const MIN_WORDS = 170; // asked for 200-300; a little slack either side
const MAX_WORDS = 360;

const DISTRICT_DIV = {};
for (const [division, list] of Object.entries(DIVISIONS)) for (const e of list) DISTRICT_DIV[e.split('|')[0].toLowerCase()] = { district: e.split('|')[0], division };

const words = (paras) => paras.join(' ').split(/\s+/).filter(Boolean).length;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, ' ').trim();

function slug(article) {
  const base = norm(article.en.headline).split(' ').filter(Boolean).slice(0, 9).join('-').slice(0, 70) || 'article';
  const h = crypto.createHash('sha1').update(article.en.headline + article.hi.headline + article.time).digest('hex').slice(0, 6);
  return `${base}-${h}`;
}

// Returns [article, null] or [null, reason].
function check(d, existing) {
  if (!d || typeof d !== 'object') return [null, 'not an object'];
  const section = d.section === 'national' ? 'national' : ['up', 'positive'].includes(d.section) || d.positive ? 'up' : null;
  if (!section) return [null, 'section must be "up" or "national"'];
  const out = { section, positive: section === 'up' && (!!d.positive || d.section === 'positive') };
  for (const l of ['hi', 'en']) {
    const v = d[l];
    if (!v || !v.headline || !Array.isArray(v.body)) return [null, `missing ${l} headline or body`];
    const body = v.body.map((p) => String(p).trim()).filter(Boolean);
    const n = words(body);
    if (n < MIN_WORDS || n > MAX_WORDS) return [null, `${l} body is ${n} words (needs 200-300)`];
    if (/https?:\/\//.test(body.join(' '))) return [null, `${l} body contains a link`];
    out[l] = { headline: String(v.headline).trim(), summary: String(v.summary || '').trim(), body };
  }
  if (section === 'up') {
    const dd = DISTRICT_DIV[String(d.district || '').toLowerCase()];
    if (d.district && !dd) return [null, `unknown district "${d.district}"`];
    out.district = dd ? dd.district : 'Uttar Pradesh';
    out.division = dd ? dd.division : 'State';
  }
  out.category = String(d.category || '').slice(0, 30);
  out.importance = Math.max(1, Math.min(5, Number(d.importance) || 3));
  const p = d.photo || {};
  if (/^https:\/\/[^\s"'<>]+$/.test(p.url || '')) out.photo = { url: p.url, credit: String(p.credit || '').slice(0, 80), caption: String(p.caption || '').slice(0, 200) };
  out.sources = (Array.isArray(d.sources) ? d.sources : []).filter((s) => s && /^https?:\/\//.test(s.url || '')).slice(0, 8);
  if (d.byline) out.byline = String(d.byline).slice(0, 60);
  out.time = d.time && !isNaN(new Date(d.time)) && new Date(d.time) <= new Date() ? new Date(d.time).toISOString() : new Date().toISOString();
  const k = norm(out.en.headline);
  const kh = norm(out.hi.headline);
  if (existing.some((a) => norm(a.en.headline) === k || norm(a.hi.headline) === kh)) return [null, 'already published'];
  out.id = slug(out);
  return [out, null];
}

// The home page's list: everything it needs, nothing it doesn't (no bodies, no sources).
function card(a) {
  const c = { id: a.id, section: a.section, time: a.time, importance: a.importance, category: a.category };
  if (a.positive) c.positive = true;
  if (a.district) Object.assign(c, { district: a.district, districtHi: hiName(a.district), division: a.division, divisionHi: hiDivision(a.division) });
  if (a.photo) c.photo = { url: a.photo.url, credit: a.photo.credit };
  if (a.byline) c.byline = a.byline;
  c.hi = { headline: a.hi.headline, summary: a.hi.summary };
  c.en = { headline: a.en.headline, summary: a.en.summary };
  return c;
}

function page(a) {
  const c = card(a);
  const place = (l) => (a.district ? (l === 'hi' ? hiName(a.district) : a.district) : l === 'hi' ? 'देश' : 'India');
  const by = (l) => a.byline || (l === 'hi' ? 'उत्तर प्रदेश स्टोरी न्यूज़ डेस्क' : 'Uttar Pradesh Story news desk');
  const date = (l) => new Date(a.time).toLocaleString(l === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const block = (l) => `<div class="lv" data-l="${l}" lang="${l}">
   <div class="kick">${esc(place(l))}${a.category && l === 'en' ? ' · ' + esc(a.category) : ''}</div>
   <h1>${esc(a[l].headline)}</h1>
   ${a[l].summary ? `<p class="standfirst">${esc(a[l].summary)}</p>` : ''}
   <p class="byline">${esc(by(l))} · <time datetime="${a.time}">${esc(date(l))}</time></p>
  </div>`;
  const body = (l) => `<div class="body lv" data-l="${l}" lang="${l}">${a[l].body.map((p) => `<p>${esc(p)}</p>`).join('\n')}</div>`;
  const ld = {
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: a.hi.headline, alternativeHeadline: a.en.headline,
    datePublished: a.time, inLanguage: 'hi', author: { '@type': a.byline ? 'Person' : 'Organization', name: a.byline || 'Uttar Pradesh Story' },
    publisher: { '@type': 'Organization', name: 'Uttar Pradesh Story', logo: { '@type': 'ImageObject', url: `${SITE}/logo.png` } },
    mainEntityOfPage: `${SITE}/news/${a.id}`, ...(a.photo ? { image: [a.photo.url] } : {}),
  };
  return `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(a.hi.headline)} · Uttar Pradesh Story</title>
<meta name="description" content="${esc(a.hi.summary || a.hi.body[0].slice(0, 160))}">
<link rel="canonical" href="${SITE}/news/${a.id}">
<meta property="og:site_name" content="Uttar Pradesh Story">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(a.hi.headline)}">
<meta property="og:description" content="${esc(a.hi.summary)}">
<meta property="og:url" content="${SITE}/news/${a.id}">
${a.photo ? `<meta property="og:image" content="${esc(a.photo.url)}">\n<meta name="twitter:card" content="summary_large_image">` : `<meta property="og:image" content="${SITE}/logo.png">`}
<link rel="icon" href="/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800&family=Hind:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>

<div class="strip"><div class="wrap">
  <span class="live" data-t="live">Live</span>
  <div class="tick" aria-label="Latest headlines"><span id="tick"></span></div>
  <span class="date" id="today"></span>
</div></div>

<header>
  <div class="wrap mast">
    <a class="logo" href="/" id="top"><img src="/logo.png" alt="Uttar Pradesh Story" width="464" height="192"><small data-t="tagline">Every story from all 75 districts</small></a>
    <div class="tools"><form class="search" id="sf" role="search"><input id="q" type="search" placeholder="Search a district or story" aria-label="Search stories" data-tp="searchPh"><button data-t="search">Search</button></form><button type="button" class="lang" id="lang" lang="hi">हिंदी</button></div>
  </div>
  <div class="wrap"><nav class="scroll" aria-label="Sections">
    <a href="/#up" data-t="navUp">Uttar Pradesh</a><a href="/#desh" data-t="navNat">Desh · National</a><a href="/#achhi" data-t="navPos">Achhi Khabar</a>
  </nav></div>
</header>

<main class="story wrap">
 <article>
  ${block('hi')}
  ${block('en')}
  <figure class="hero-ph" id="ph"></figure>
  ${body('hi')}
  ${body('en')}
 </article>
</main>

<section class="band rel" id="relband" hidden>
  <div class="wrap">
    <div class="sec-h"><h2 id="relh"></h2></div>
    <div class="rel-grid" id="rel"></div>
  </div>
</section>

<section class="wrap latest" id="latestband" hidden>
  <div class="sec-h"><h2 data-t="latest">Latest from Uttar Pradesh</h2></div>
  <ul class="feed" id="latest"></ul>
  <p><a class="more" href="/" id="back" data-t="back">See all of today’s stories</a></p>
</section>

<footer>
  <div class="wrap">
    <div class="cols">
      <div><a class="logo" href="/"><img src="/logo.png" alt="Uttar Pradesh Story" width="464" height="192" style="height:64px"></a><p data-t="about">Every story from all 75 districts, the national news that matters, and the good news from home.</p></div>
      <div><b data-t="sections">Sections</b><a href="/#up" data-t="navUp">Uttar Pradesh</a><a href="/#desh" data-t="national">National</a><a href="/#achhi" data-t="navPos">Achhi Khabar</a><a href="/contribute" data-t="write">Write for us</a></div>
    </div>
    <p class="note" data-t="credit"></p>
  </div>
</footer>

<script type="application/json" id="art">${JSON.stringify(c).replace(/</g, '\\u003c')}</script>
<script src="/common.js"></script>
<script src="/article.js"></script>
</body>
</html>
`;
}

function sitemap(list) {
  const urls = [`<url><loc>${SITE}/</loc><changefreq>hourly</changefreq></url>`, ...list.map((a) => `<url><loc>${SITE}/news/${a.id}</loc><lastmod>${a.time}</lastmod></url>`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

// photos: look up the main photo of the source articles for every article that has none (network).
async function run({ rebuild = false, photos = false, fetchImpl } = {}) {
  const all = readJson(DATA, []);
  const files = fs.existsSync(INBOX) ? fs.readdirSync(INBOX).filter((f) => f.endsWith('.json')).sort() : [];
  const written = [];
  const errors = [];
  for (const f of files) {
    const full = path.join(INBOX, f);
    let drafts;
    try { drafts = JSON.parse(fs.readFileSync(full, 'utf8')); } catch (e) { errors.push({ file: f, error: 'bad JSON: ' + e.message }); fs.unlinkSync(full); continue; }
    for (const d of Array.isArray(drafts) ? drafts : [drafts]) {
      const [a, err] = check(d, all);
      if (err) errors.push({ file: f, headline: d?.en?.headline || d?.hi?.headline || '', error: err });
      else { all.push(a); written.push(a); }
    }
    fs.unlinkSync(full);
  }
  all.sort((x, y) => new Date(y.time) - new Date(x.time));
  const pictured = photos ? await addPhotos(all, fetchImpl ? { fetchImpl } : {}) : [];
  const touched = new Map([...written, ...pictured].map((a) => [a.id, a]));
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.writeFileSync(DATA, JSON.stringify(all, null, 1) + '\n');
  fs.mkdirSync(path.join(PUB, 'news'), { recursive: true });
  for (const a of rebuild ? all : touched.values()) fs.writeFileSync(path.join(PUB, 'news', `${a.id}.html`), page(a));
  fs.writeFileSync(path.join(PUB, 'articles.json'), JSON.stringify({ updated: new Date().toISOString(), articles: all.slice(0, ON_HOME).map(card) }));
  fs.writeFileSync(path.join(PUB, 'sitemap.xml'), sitemap(all));
  const log = readJson(LOG, []);
  log.push({ at: new Date().toISOString(), written: written.map((a) => a.id), errors, photos: pictured.length });
  fs.writeFileSync(LOG, JSON.stringify(log.slice(-60), null, 1) + '\n');
  return { written, errors, pictured };
}

// node scripts/publish.js --check : validate the drafts in inbox/ without publishing anything.
function dryCheck() {
  const all = readJson(DATA, []);
  let bad = 0, ok = 0;
  for (const f of fs.readdirSync(INBOX).filter((x) => x.endsWith('.json'))) {
    let drafts;
    try { drafts = JSON.parse(fs.readFileSync(path.join(INBOX, f), 'utf8')); } catch (e) { console.log(`${f}: bad JSON: ${e.message}`); bad++; continue; }
    for (const d of Array.isArray(drafts) ? drafts : [drafts]) {
      const [a, err] = check(d, all);
      if (err) { bad++; console.log(`${f}: REJECT ${d?.en?.headline || ''}: ${err}`); }
      else { ok++; all.push(a); console.log(`${f}: ok (${words(a.hi.body)} hi / ${words(a.en.body)} en words) ${a.en.headline}`); }
    }
  }
  console.log(`${ok} ok, ${bad} rejected`);
  return bad;
}

if (require.main === module && process.argv.includes('--check')) process.exit(dryCheck() ? 1 : 0);
else if (require.main === module) {
  run({ rebuild: process.argv.includes('--rebuild'), photos: !process.argv.includes('--no-photos') }).then((r) => {
    console.log(`Published ${r.written.length} article(s), ${r.errors.length} rejected, ${r.pictured.length} photo(s) found.`);
    for (const e of r.errors) console.log(`  rejected ${e.file}: ${e.headline} (${e.error})`);
  });
}

module.exports = { run, check, card, page, words };
