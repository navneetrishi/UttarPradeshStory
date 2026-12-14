const assert = require('node:assert');
const test = require('node:test');

// An in-memory stand-in for the Upstash Redis REST API, enough for the commands the contributor code uses.
const db = new Map();
function redis(args) {
  const [c, k, ...a] = args;
  switch (c) {
    case 'GET': return db.has(k) ? db.get(k) : null;
    case 'SET': if (a.includes('NX') && db.has(k)) return null; db.set(k, a[0]); return 'OK';
    case 'DEL': return db.delete(k) ? 1 : 0;
    case 'INCR': { const n = Number(db.get(k) || 0) + 1; db.set(k, String(n)); return n; }
    case 'EXPIRE': return 1;
    case 'LPUSH': { const l = db.get(k) || []; l.unshift(...a); db.set(k, l); return l.length; }
    case 'LREM': { const l = (db.get(k) || []).filter((x) => x !== a[1]); db.set(k, l); return 1; }
    case 'LRANGE': return (db.get(k) || []).slice(Number(a[0]), Number(a[1]) + 1);
    case 'MGET': return [k, ...a].map((x) => (db.has(x) ? db.get(x) : null));
    default: throw new Error('unknown ' + c);
  }
}
process.env.KV_REST_API_URL = 'https://redis.test';
process.env.KV_REST_API_TOKEN = 't';
process.env.ADMIN_PASSWORD = 'secret-pass';
global.fetch = async (url, opts) => ({ ok: true, json: async () => ({ result: redis(JSON.parse(opts.body)) }) });

const c = require('../lib/contrib');
const contribute = require('../api/contribute');
const admin = require('../api/admin');
const stories = require('../api/stories');
const image = require('../api/image');

const jpeg = () => 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, 7)]).toString('base64');
const good = (extra) => ({
  title: 'Gorakhpur village school gets a new library',
  body: 'गांव के लोगों ने मिलकर स्कूल के लिए एक नई लाइब्रेरी बनाई है। इसमें दो सौ से ज़्यादा किताबें हैं और बच्चे रोज़ शाम को यहां पढ़ने आते हैं।',
  district: 'Gorakhpur', place: 'Pipraich', name: 'Asha Devi', contact: '98765 43210', consent: true,
  photos: [jpeg()], captions: ['The new library'], ...extra,
});
function call(handler, { method = 'GET', body, query = {}, headers = {} } = {}) {
  return new Promise((resolve) => {
    const out = { headers: {} };
    const res = {
      setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
      status(code) { out.status = code; return res; },
      json(j) { out.json = j; resolve(out); },
      send(b) { out.body = b; resolve(out); },
      end() { resolve(out); },
    };
    handler({ method, body, query, headers: { 'x-forwarded-for': '1.2.3.4', ...headers } }, res);
  });
}

test('check accepts a good story and keeps its language', () => {
  const out = c.check(good());
  assert.ok(!out.error, out.error);
  assert.strictEqual(out.sub.lang, 'hi');
  assert.strictEqual(out.sub.status, 'pending');
  assert.strictEqual(out.photos.length, 1);
  assert.strictEqual(c.check(good({ title: 'A short English headline here', body: 'x'.repeat(100) })).sub.lang, 'en');
});
test('check rejects bad input', () => {
  assert.strictEqual(c.check(good({ title: 'short' })).error, 'title');
  assert.strictEqual(c.check(good({ body: 'too short' })).error, 'body');
  assert.strictEqual(c.check(good({ district: 'Mumbai' })).error, 'district');
  assert.strictEqual(c.check(good({ contact: 'call me' })).error, 'contact');
  assert.strictEqual(c.check(good({ consent: false })).error, 'consent');
  assert.strictEqual(c.check(good({ photos: ['data:image/png;base64,AAAA'] })).error, 'photo');
  assert.strictEqual(c.check(good({ website: 'http://spam' })).error, 'spam');
});
test('contributor codes', () => {
  process.env.CONTRIBUTOR_CODES = 'ramesh-42, sita-77';
  assert.strictEqual(c.check(good()).error, 'code');
  assert.strictEqual(c.check(good({ code: 'nope' })).error, 'code');
  assert.ok(!c.check(good({ code: 'sita-77' })).error);
  delete process.env.CONTRIBUTOR_CODES;
});
test('public view never shows contact details', () => {
  const v = c.publicView(c.check(good()).sub);
  assert.ok(!('contact' in v) && !('code' in v));
  assert.strictEqual(v.districtHi, 'गोरखपुर');
});

test('submit, review, approve, read, take down', async () => {
  db.clear();
  const sent = await call(contribute, { method: 'POST', body: good() });
  assert.strictEqual(sent.status, 200);
  const id = sent.json.id;
  assert.match(id, /^[0-9a-f]{12}$/);

  // Not on the site yet, and its photo is private.
  assert.strictEqual((await call(stories)).json.stories.length, 0);
  assert.strictEqual((await call(stories, { query: { id } })).status, 404);
  assert.strictEqual((await call(image, { query: { id: `${id}-0` } })).status, 404);

  // Admin needs the password.
  assert.strictEqual((await call(admin, { method: 'POST', body: { action: 'list' } })).status, 401);
  assert.strictEqual((await call(admin, { method: 'POST', body: { action: 'list' }, headers: { 'x-admin-key': 'wrong' } })).status, 401);
  const key = { 'x-admin-key': 'secret-pass' };
  const listed = await call(admin, { method: 'POST', body: { action: 'list' }, headers: key });
  assert.strictEqual(listed.json.pending.length, 1);
  assert.strictEqual(listed.json.pending[0].contact, '98765 43210');
  assert.strictEqual((await call(image, { query: { id: `${id}-0` }, headers: key })).status, 200);

  const ok = await call(admin, { method: 'POST', body: { action: 'approve', id, title: 'Pipraich gets a village library' }, headers: key });
  assert.strictEqual(ok.json.story.status, 'published');

  const pub = (await call(stories)).json.stories;
  assert.strictEqual(pub.length, 1);
  assert.strictEqual(pub[0].title, 'Pipraich gets a village library');
  assert.ok(!('contact' in pub[0]));
  const img = await call(image, { query: { id: `${id}-0` } });
  assert.strictEqual(img.status, 200);
  assert.strictEqual(img.headers['content-type'], 'image/jpeg');
  assert.strictEqual(img.body[0], 0xff);

  await call(admin, { method: 'POST', body: { action: 'unpublish', id }, headers: key });
  assert.strictEqual((await call(stories)).json.stories.length, 0);
  assert.ok(![...db.keys()].some((k) => k.startsWith('img:') || k.startsWith('sub:')));
});

test('reject deletes a pending story', async () => {
  db.clear();
  const { json } = await call(contribute, { method: 'POST', body: good() });
  await call(admin, { method: 'POST', body: { action: 'reject', id: json.id }, headers: { 'x-admin-key': 'secret-pass' } });
  assert.strictEqual((await call(admin, { method: 'POST', body: { action: 'list' }, headers: { 'x-admin-key': 'secret-pass' } })).json.pending.length, 0);
});

test('one address can send 5 stories an hour; a bot gets a fake ok', async () => {
  db.clear();
  for (let i = 0; i < 5; i++) assert.strictEqual((await call(contribute, { method: 'POST', body: good() })).status, 200);
  assert.strictEqual((await call(contribute, { method: 'POST', body: good() })).status, 429);
  db.clear();
  const bot = await call(contribute, { method: 'POST', body: good({ website: 'x' }) });
  assert.ok(bot.json.ok && !bot.json.id);
  assert.strictEqual((db.get('subs:pending') || []).length, 0);
});

test('admin locks out after 10 wrong passwords', async () => {
  db.clear();
  for (let i = 0; i < 10; i++) await call(admin, { method: 'POST', body: { action: 'list' }, headers: { 'x-admin-key': 'bad' } });
  assert.strictEqual((await call(admin, { method: 'POST', body: { action: 'list' }, headers: { 'x-admin-key': 'secret-pass' } })).status, 429);
});

test('without ADMIN_PASSWORD only the built-in password works', () => {
  const saved = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  assert.ok(!c.adminOk('secret-pass'));
  assert.ok(!c.adminOk(''));
  process.env.ADMIN_PASSWORD = saved;
});
