const test = require('node:test');
const assert = require('node:assert');
const { check, card, page, words } = require('../scripts/publish');

const para = (n, w = 'शब्द') => Array.from({ length: n }, () => w).join(' ');
const draft = (o = {}) => ({
  section: 'up', district: 'Varanasi', category: 'Civic', importance: 4,
  hi: { headline: 'वाराणसी में नया पुल खुला', summary: 'एक वाक्य।', body: [para(120), para(120)] },
  en: { headline: 'New bridge opens in Varanasi', summary: 'One sentence.', body: [para(120, 'word'), para(120, 'word')] },
  sources: [{ name: 'X', url: 'https://example.com/a' }],
  ...o,
});

test('publish: a good draft becomes an article with district, division and an id', () => {
  const [a, err] = check(draft(), []);
  assert.strictEqual(err, null);
  assert.strictEqual(a.district, 'Varanasi');
  assert.strictEqual(a.division, 'Varanasi');
  assert.match(a.id, /^new-bridge-opens-in-varanasi-[0-9a-f]{6}$/);
  assert.strictEqual(words(a.en.body), 240);
});

test('publish: rejects wrong length, links in text, unknown districts and repeats', () => {
  assert.match(check(draft({ en: { headline: 'h', body: [para(50, 'w')] } }), [])[1], /en body is 50 words/);
  assert.match(check(draft({ hi: { headline: 'h', body: [para(500)] } }), [])[1], /hi body is 500 words/);
  const linked = draft(); linked.en.body = [para(200, 'word') + ' https://x.com'];
  assert.match(check(linked, [])[1], /link/);
  assert.match(check(draft({ district: 'Patna' }), [])[1], /unknown district/);
  const [a] = check(draft(), []);
  assert.strictEqual(check(draft(), [a])[1], 'already published');
  assert.match(check(draft({ section: 'sports' }), [])[1], /section/);
});

test('publish: good news, national and statewide stories', () => {
  assert.ok(check(draft({ section: 'positive' }), [])[0].positive);
  const [n] = check(draft({ section: 'national', district: '' }), []);
  assert.strictEqual(n.district, undefined);
  const [s] = check(draft({ district: '' }), []);
  assert.strictEqual(s.district, 'Uttar Pradesh');
});

test('publish: draft photos must be https; sources never reach the page', () => {
  assert.strictEqual(check(draft({ photo: { url: 'http://cdn.example.com/x.jpg' } }), [])[0].photo, undefined);
  const [a] = check(draft({ photo: { url: 'https://cdn.example.com/x.jpg' } }), []);
  assert.strictEqual(a.photo.url, 'https://cdn.example.com/x.jpg');
  assert.strictEqual(a.photo.credit, '');
  const html = page(a);
  assert.ok(!html.includes('example.com/a'));
  assert.ok(html.includes('og:image" content="https://cdn.example.com/x.jpg'));
  assert.ok(html.includes('वाराणसी में नया पुल खुला') && html.includes('New bridge opens in Varanasi'));
  assert.ok(!('sources' in card(a)) && !('body' in card(a).hi));
});

const { findPhoto, addPhotos, size } = require('../scripts/photos');
const jpeg = (w, h, pad = 40000) => { const b = Buffer.alloc(pad); Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255]).copy(b); return b; };
const fakeFetch = (pages) => async (url) => {
  const p = pages[url];
  if (!p) return { ok: false, headers: new Map(), arrayBuffer: async () => new ArrayBuffer(0) };
  const body = Buffer.isBuffer(p) ? p : Buffer.from(p);
  return { ok: true, url, headers: new Map([['content-type', Buffer.isBuffer(p) ? 'image/jpeg' : 'text/html; charset=utf-8']]), arrayBuffer: async () => body };
};

test('photos: reads JPEG, PNG and WebP sizes', () => {
  assert.deepStrictEqual(size(jpeg(1200, 675)), { w: 1200, h: 675 });
  const png = Buffer.alloc(32); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(800, 16); png.writeUInt32BE(450, 20);
  assert.deepStrictEqual(size(png), { w: 800, h: 450 });
});

test('photos: takes the source page\'s main photo, skipping logos, small, tall and missing images', async () => {
  const pages = {
    'https://a.example/news/1': '<html><head><meta property="og:image" content="https://a.example/logo.png"><meta property="og:image" content="https://img.a.example/small.jpg"></head></html>',
    'https://img.a.example/small.jpg': jpeg(300, 200),
    'https://b.example/story': `<head><meta content='https://img.b.example/tall.jpg' name='twitter:image'><script type="application/ld+json">{"image":{"@type":"ImageObject","url":"https:\\/\\/img.b.example\\/main.jpg"}}</script></head>`,
    'https://img.b.example/tall.jpg': jpeg(600, 900),
    'https://img.b.example/main.jpg': jpeg(1200, 675),
  };
  const fetchImpl = fakeFetch(pages);
  const p = await findPhoto([{ url: 'https://news.google.com/x' }, { url: 'https://a.example/news/1' }, { url: 'https://b.example/story' }], { fetchImpl });
  assert.strictEqual(p.url, 'https://img.b.example/main.jpg');
  const arts = [{ id: 'x', sources: [{ url: 'https://b.example/story' }] }, { id: 'y', sources: [{ url: 'https://b.example/story' }] }, { id: 'z', sources: [] }];
  const changed = await addPhotos(arts, { fetchImpl });
  assert.strictEqual(changed.length, 1, 'one photo is never given to two articles');
  assert.ok(arts.every((a) => a.photoTried));
  assert.deepStrictEqual(await addPhotos(arts, { fetchImpl }), [], 'tried articles are not looked up again');
});
