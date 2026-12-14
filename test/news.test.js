const assert = require('node:assert');
const test = require('node:test');
const { buildNews, parseRss, isPositive, isUp } = require('../lib/news');
const { findDistrict, DISTRICT_COUNT } = require('../lib/districts');

const item = (t, src = 'Example Times', mins = 5) =>
  `<item><title>${t} - ${src}</title><link>https://example.com/${encodeURIComponent(t)}</link><pubDate>${new Date(Date.now() - mins * 60000).toUTCString()}</pubDate><description>&lt;a href="x"&gt;${t}&lt;/a&gt;</description><source url="https://example.com">${src}</source></item>`;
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
  const fake = async (url) => ({ ok: true, text: async () => (url.includes('NATION') ? feeds.nat : /wins|success/.test(decodeURIComponent(url)) ? feeds.pos : feeds.up) });
  const d = await buildNews(fake);
  assert.deepStrictEqual(d.up.map((x) => x.district), ['Gorakhpur', 'Meerut']);
  assert.deepStrictEqual(d.national.map((x) => x.title), ['Parliament passes new bill on data']);
  assert.deepStrictEqual(d.positive.map((x) => x.title), ['Gorakhpur student wins gold medal in national games', 'Uttar Pradesh women self-help group transforms village']);
});
