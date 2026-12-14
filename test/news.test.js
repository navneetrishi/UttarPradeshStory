const assert = require('node:assert');
const test = require('node:test');
const { buildNews, parseRss, isPositive, isUp } = require('../lib/news');
const { findDistrict, DISTRICT_COUNT } = require('../lib/districts');

const item = (t, src = 'Example Times', mins = 5) =>
  `<item><title>${t} - ${src}</title><link>https://example.com/${encodeURIComponent(t)}</link><pubDate>${new Date(Date.now() - mins * 60000).toUTCString()}</pubDate><description>&lt;a href="x"&gt;${t}&lt;/a&gt;</description><source url="https://example.com">${src}</source></item>`;
// A PNG header of the given size, served for any img.example.com URL; names with "small" are 300 px wide.
const png = (w, h) => { const b = Buffer.alloc(24); Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
const imgResponse = (url) => ({ ok: true, status: 200, headers: { get: () => 'image/png' }, arrayBuffer: async () => png(/small/.test(url) ? 300 : 1600, /small/.test(url) ? 200 : 900) });
const withImages = (fake) => async (url, opts) => (url.includes('img.example.com') ? imgResponse(url) : fake(url, opts));
const rss = (...items) => `<?xml version="1.0"?><rss><channel>${items.join('')}</channel></rss>`;

test('all 75 districts are listed', () => assert.strictEqual(DISTRICT_COUNT, 75));
test('district matching prefers longer names and aliases', () => {
  assert.deepStrictEqual(findDistrict('Fire in Kanpur Dehat village'), { district: 'Kanpur Dehat', division: 'Kanpur' });
  assert.strictEqual(findDistrict('Noida traffic update').district, 'Gautam Buddh Nagar');
  assert.strictEqual(findDistrict('Allahabad High Court ruling').district, 'Prayagraj');
  assert.strictEqual(findDistrict('Maui wildfire'), null);
});
test('parseRss strips source and decodes entities', () => {
  const [a] = parseRss(rss(item('Lucknow &amp; Kanpur get new buses')));
  assert.strictEqual(a.title, 'Lucknow & Kanpur get new buses');
  assert.strictEqual(a.source, 'Example Times');
  assert.strictEqual(a.summary, '');
});
test('positive filter', () => {
  assert.ok(isPositive({ title: 'Bahraich girl wins national science award', summary: '' }));
  assert.ok(!isPositive({ title: 'Two killed as bus wins race to crash', summary: '' }));
  assert.ok(!isPositive({ title: 'Court case filed over award', summary: '' }));
  assert.ok(isPositive({ title: 'Varanasi village tops first ever cleanliness ranking', summary: '' }));
});
test('isUp', () => {
  assert.ok(isUp({ title: 'Uttar Pradesh cabinet meets' }));
  assert.ok(!isUp({ title: 'Mumbai rains disrupt trains' }));
});
test('buildNews splits UP, national and positive', async () => {
  const feeds = {
    up: rss(item('Gorakhpur student wins gold medal in national games', 'A', 3), item('Meerut police arrest two in theft case', 'B', 10), item('Mumbai stock market rises', 'C', 2)),
    nat: rss(item('Parliament passes new bill on data', 'D', 1), item('Gorakhpur student wins gold medal in national games', 'E', 1)),
    pos: rss(item('Uttar Pradesh women self-help group transforms village', 'F', 600)),
  };
  const fake = async (url) => ({ ok: true, text: async () => (!url.includes('news.google.com') ? '' : url.includes('NATION') ? feeds.nat : /wins|success/.test(decodeURIComponent(url)) ? feeds.pos : feeds.up) });
  const d = await buildNews(withImages(fake));
  assert.deepStrictEqual(d.up.map((x) => x.district), ['Gorakhpur', 'Meerut']);
  assert.deepStrictEqual(d.national.map((x) => x.title), ['Parliament passes new bill on data']);
  assert.deepStrictEqual(d.positive.map((x) => x.title), ['Gorakhpur student wins gold medal in national games', 'Uttar Pradesh women self-help group transforms village']);
});

test('findImage picks the largest media image and skips logos', () => {
  const { findImage } = require('../lib/news');
  const raw = `<item><media:content url="https://img.example.com/a-small.jpg" width="300" medium="image"/><media:content url="https://img.example.com/a-big.jpg" width="1200" medium="image"/><media:thumbnail url="https://img.example.com/logo.png"/></item>`;
  assert.strictEqual(findImage(raw, ''), 'https://img.example.com/a-big.jpg');
  assert.strictEqual(findImage('<item></item>', '&lt;img src="http://img.example.com/p.jpg"&gt;'), 'https://img.example.com/p.jpg');
  assert.strictEqual(findImage('<item><enclosure url="https://img.example.com/e.jpg" type="image/jpeg"/></item>', ''), 'https://img.example.com/e.jpg');
});

test('city feeds tag stories, photos carry over between copies, og:image fills gaps', async () => {
  const cfg = require('../lib/config');
  const saved = { ...cfg };
  cfg.upFeeds = [{ url: 'https://city.example/feed', district: 'Lucknow' }, 'https://gn.example/up'];
  cfg.nationalFeeds = []; cfg.positiveFeeds = [];
  const city = `<rss><channel><item><title>Man saves child from drain in Alambagh - City Paper</title><link>https://paper.example/one</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
  const gnFeed = `<rss><channel><item><title>Kanpur bridge reopens for traffic - Paper Two</title><link>https://news.google.com/rss/articles/x</link><pubDate>${new Date().toUTCString()}</pubDate></item><item><title>Man saves child from drain in Alambagh - City Paper</title><link>https://news.google.com/rss/articles/y</link><media:content url="https://img.example.com/drain.jpg" medium="image"/></item></channel></rss>`;
  const fake = async (url) => ({ ok: true, text: async () => (url.includes('city.example') ? city : url.includes('gn.example') ? gnFeed : '<html><meta property="og:image" content="https://img.example.com/og.jpg"><meta property="og:description" content="A passer-by pulled the boy out of the open drain on Sunday."></html>') });
  const d = await buildNews(withImages(fake));
  Object.assign(cfg, saved);
  const drain = d.up.find((x) => x.title.startsWith('Man saves'));
  assert.strictEqual(drain.district, 'Lucknow');
  // The article page's og:image is checked first and is sharp, so it wins over the feed photo.
  assert.strictEqual(drain.image, 'https://img.example.com/og.jpg');
  assert.strictEqual(drain.summary, 'A passer-by pulled the boy out of the open drain on Sunday.');
  assert.match(drain.id, /^[0-9a-f]{12}$/);
  assert.strictEqual(d.up.find((x) => x.title.startsWith('Kanpur')).image, '');
});

test('price tickers and politics stay out', () => {
  const cfg = require('../lib/config');
  assert.ok(cfg.skipTitles.some((rx) => rx.test('Gold Rate Today in Jhansi 14th December')));
  assert.ok(cfg.skipTitles.some((rx) => rx.test('Silver Rate Today in Uttar Pradesh')));
  assert.ok(!cfg.skipTitles.some((rx) => rx.test('Mirzapur girl wins gold in boxing')));
  assert.ok(!isPositive({ title: 'Yogi launches campaign for BJP 2027 poll manifesto', summary: '' }));
  assert.ok(!isPositive({ title: 'Pak drones were like sparklers during Op Sindoor', summary: '' }));
  assert.ok(isPositive({ title: 'Lulu Group opens food processing hub in Greater Noida', summary: '' }));
});

test('GNews API stories are merged in with their photos', async () => {
  const cfg = require('../lib/config');
  const saved = { ...cfg };
  cfg.upFeeds = ['https://rss.example/up']; cfg.nationalFeeds = []; cfg.positiveFeeds = [];
  process.env.GNEWS_API_KEY = 'test-key';
  const rssXml = `<rss><channel><item><title>Agra metro trial run begins - Paper</title><link>https://news.google.com/rss/articles/a</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
  const api = { articles: [
    { title: 'Agra metro trial run begins', url: 'https://paper.example/agra', description: 'Trial on the first stretch.', image: 'https://img.example.com/agra.jpg', publishedAt: new Date().toISOString(), source: { name: 'Paper' } },
    { title: 'Silver Rate Today in Lucknow', url: 'https://x.example/s', image: 'https://img.example.com/s.jpg', publishedAt: new Date().toISOString(), source: { name: 'X' } },
  ] };
  const seen = [];
  const fake = async (url) => { seen.push(url); return url.includes('gnews.io') ? { ok: true, json: async () => api } : { ok: true, text: async () => (url.includes('rss.example') ? rssXml : '') }; };
  const d = await buildNews(withImages(fake));
  delete process.env.GNEWS_API_KEY; Object.assign(cfg, saved);
  assert.ok(seen.some((u) => u.includes('gnews.io/api/v4/search') && u.includes('apikey=test-key')));
  const agra = d.up.filter((x) => x.title === 'Agra metro trial run begins');
  assert.strictEqual(agra.length, 1);
  assert.strictEqual(agra[0].image, 'https://img.example.com/agra.jpg');
  assert.ok(!d.up.some((x) => /Silver Rate/.test(x.title)));
});

test('Hindi edition: districts, good news and filters', async () => {
  assert.ok(isPositive({ title: 'आगरा की बेटी ने जीता स्वर्ण पदक', summary: '' }));
  assert.ok(!isPositive({ title: 'लखनऊ में हादसा, दो घायल', summary: '' }));
  assert.ok(!isPositive({ title: 'मेरठ में चोर गिरफ्तार, पुलिस ने किया सम्मान', summary: '' }));
  assert.ok(isUp({ title: 'उत्तर प्रदेश में ठंड बढ़ी' }));
  const cfg = require('../lib/config');
  assert.ok(cfg.skipTitles.some((rx) => rx.test('आज का सोने का भाव: लखनऊ में गोल्ड रेट')));
  const xml = `<rss><channel><item><title>वाराणसी में गंगा आरती के लिए नई व्यवस्था - अखबार</title><link>https://paper.example/hi1</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
  const fake = async (url) => ({ ok: true, text: async () => (url.includes('hl=hi') && !url.includes('NATION') && !url.includes('%E0%A4%B8%E0%A4%AE%E0%A5%8D%E0%A4%AE%E0%A4%BE%E0%A4%A8') ? xml : '') });
  const d = await buildNews(fake, 'hi');
  assert.strictEqual(d.lang, 'hi');
  assert.strictEqual(d.up.length, 1);
  assert.strictEqual(d.up[0].district, 'Varanasi');
  assert.strictEqual(d.up[0].districtHi, 'वाराणसी');
  assert.strictEqual(d.up[0].divisionHi, 'वाराणसी');
});

test('blurry photos are dropped and CDN thumbnails are upgraded', async () => {
  const { upgrade, bestImage, readSize } = require('../lib/images');
  assert.strictEqual(upgrade('https://www.hindustantimes.com/ht-img/img/2026/09/22/148x111/a.jpg'), 'https://www.hindustantimes.com/ht-img/img/2026/09/22/1600x900/a.jpg');
  assert.strictEqual(upgrade('https://static.toiimg.com/thumb/msid-1,width-400,height-225,resizemode-4/a.jpg'), 'https://static.toiimg.com/thumb/msid-1,width-1280,height-720,resizemode-4/a.jpg');
  assert.strictEqual(upgrade('https://img.example.com/a.jpg?w=414&q=55'), 'https://img.example.com/a.jpg?w=1280&q=85');
  assert.deepStrictEqual(readSize(png(1600, 900)), { w: 1600, h: 900 });
  const f = withImages(async () => ({ ok: false }));
  assert.strictEqual(await bestImage(['https://img.example.com/small-only.jpg'], f), null);
  assert.strictEqual((await bestImage(['https://img.example.com/small-x.jpg', 'https://img.example.com/big.jpg'], f)).url, 'https://img.example.com/big.jpg');
});

test('topics: stories get a photo of their subject', async () => {
  const { topicOf } = require('../lib/topics');
  assert.strictEqual(topicOf('Lucknow police arrest two in chain-snatching case').id, 'police');
  assert.strictEqual(topicOf('मेरठ में बोर्ड परीक्षा की तारीखें घोषित').id, 'exam');
  assert.strictEqual(topicOf('आगरा में घना कोहरा, ट्रेनें लेट').id, 'rail');
  assert.strictEqual(topicOf('Gorakhpur AIIMS opens new ward').id, 'health');
  assert.strictEqual(topicOf('Something entirely different'), null);
  const cfg = require('../lib/config');
  const saved = { ...cfg };
  cfg.upFeeds = ['https://rss.example/up']; cfg.nationalFeeds = []; cfg.positiveFeeds = [];
  process.env.PEXELS_API_KEY = 'px';
  const xml = `<rss><channel><item><title>Kanpur police arrest gang of thieves - P</title><link>https://news.google.com/rss/articles/k</link><pubDate>${new Date().toUTCString()}</pubDate></item><item><title>Kanpur police begin night patrols - P</title><link>https://news.google.com/rss/articles/k2</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`;
  const queries = [];
  const fake = async (url) => {
    if (url.includes('api.pexels.com')) { queries.push(new URL(url).searchParams.get('query')); return { ok: true, json: async () => ({ photos: [1, 2].map((i) => ({ width: 4000, url: 'https://pexels.example/p' + i, photographer: 'Asha ' + i, src: { original: 'https://images.pexels.com/photos/' + i + '/a.jpeg' } })) }) }; }
    return { ok: true, text: async () => (url.includes('rss.example') ? xml : '') };
  };
  const d = await buildNews(fake);
  delete process.env.PEXELS_API_KEY; Object.assign(cfg, saved);
  assert.deepStrictEqual(queries, ['indian police officers']);
  assert.ok(d.up.every((x) => x.imageRep && x.topic === 'police'));
  assert.notStrictEqual(d.up[0].image, d.up[1].image);
  assert.match(d.up[0].imageCredit, /Asha \d \/ Pexels/);
});

test('writer: reads the article and keeps only a 200-400 word original report', async () => {
  const { writeStory, extractArticle, words } = require('../lib/writer');
  const body = Array.from({ length: 30 }, (_, i) => `Sentence ${i} about the new bridge in Kanpur that officials opened on Monday for traffic.`).join(' ');
  const html = `<html><script type="application/ld+json">${JSON.stringify({ '@type': 'NewsArticle', articleBody: body })}</script><p>Subscribe to our newsletter</p></html>`;
  assert.ok(words(extractArticle(html)) > 300);
  const para = Array.from({ length: 60 }, () => 'word').join(' ');
  let sent;
  const fake = async (url, opts) => { sent = { url, body: JSON.parse(opts.body), key: opts.headers['x-goog-api-key'] }; return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ headline: 'Kanpur bridge opens', summary: 'A new bridge opened.', paragraphs: [para, para, para, para] }) }] } }] }) }; };
  const out = await writeStory({ title: 'Kanpur bridge opens', html, lang: 'en' }, fake, 'k');
  assert.strictEqual(out.words, 240);
  assert.strictEqual(out.paragraphs.length, 4);
  assert.match(sent.url, /generativelanguage\.googleapis\.com\/v1beta\/models\/[^:]+:generateContent/);
  assert.strictEqual(sent.key, 'k');
  assert.match(sent.body.contents[0].parts[0].text, /ONLY on the facts/);
  assert.deepStrictEqual(await writeStory({ title: 't', html: '<p>short</p>', lang: 'en' }, fake, 'k'), { error: 'source too short' });
  const tooShort = async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ headline: 'h', paragraphs: ['only a few words'] }) }] } }] }) });
  assert.match((await writeStory({ title: 't', html, lang: 'en' }, tooShort, 'k')).error, /^length/);
  assert.deepStrictEqual(await writeStory({ title: 't', html, lang: 'en' }, async () => ({ ok: false, status: 429 }), 'k'), { error: 'quota' });
});
