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

test('publish: only free Commons photos with a credit are kept; sources never reach the page', () => {
  assert.strictEqual(check(draft({ photo: { url: 'https://cdn.example.com/x.jpg', credit: 'c' } }), [])[0].photo, undefined);
  const [a] = check(draft({ photo: { url: 'https://upload.wikimedia.org/x.jpg', credit: 'A, CC BY-SA 4.0' } }), []);
  assert.strictEqual(a.photo.credit, 'A, CC BY-SA 4.0');
  const html = page(a);
  assert.ok(!html.includes('example.com/a'));
  assert.ok(html.includes('वाराणसी में नया पुल खुला') && html.includes('New bridge opens in Varanasi'));
  assert.ok(!('sources' in card(a)) && !('body' in card(a).hi));
});
