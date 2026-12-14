// Stories sent in by contributors: checking a submission, keeping it in the free Upstash Redis store,
// and the admin steps (approve, reject, take down). Nothing a contributor sends is shown until approved.
//
// Keys:  sub:<id>         the submission (JSON, contact details included; never sent to readers)
//        img:<id>:<n>     photo n of a submission, a base64 JPEG
//        subs:pending     newest-first list of ids waiting for review
//        subs:published   newest-first list of approved ids
const crypto = require('crypto');
const store = require('./store');
const { DIVISIONS, hiName } = require('./districts');

const LIMITS = { title: 200, body: 12000, minBody: 80, name: 80, contact: 120, place: 80, photos: 4, photoBytes: 900 * 1024 };
const PER_IP_HOUR = 5;
const PER_DAY = 100;

// Every district, plus "Uttar Pradesh" for a story about the whole state.
const DISTRICTS = ['Uttar Pradesh', ...Object.values(DIVISIONS).flat().map((e) => e.split('|')[0])];
const divisionOf = (d) => Object.entries(DIVISIONS).find(([, l]) => l.some((e) => e.split('|')[0] === d))?.[0] || 'State';
const districtList = () => DISTRICTS.map((en) => ({ en, hi: hiName(en) })).sort((a, b) => (a.en === 'Uttar Pradesh' ? -1 : b.en === 'Uttar Pradesh' ? 1 : a.en.localeCompare(b.en)));

const clean = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const isHindi = (s) => (s.match(/[ऀ-ॿ]/g) || []).length > (s.match(/[a-z]/gi) || []).length;
const newId = () => crypto.randomBytes(6).toString('hex');
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

// Contributor codes: CONTRIBUTOR_CODES in Vercel, comma separated (one per contributor, so one can be removed alone).
// With none set, anyone with the link can send a story (still reviewed before it appears).
const codes = () => String(process.env.CONTRIBUTOR_CODES || process.env.CONTRIBUTOR_CODE || '').split(',').map((c) => c.trim()).filter(Boolean);
const codeOk = (code) => { const list = codes(); return !list.length || list.some((c) => same(c, String(code || '').trim())); };
// The admin password: ADMIN_PASSWORD in Vercel if set, otherwise the password whose SHA-256 is below
// (given to the editor privately; only its hash is in the code). Setting ADMIN_PASSWORD replaces it.
const DEFAULT_ADMIN_SHA256 = '34fd8be9bcd921dd093b8af1a302d720048eb1461db7b7830eb3320d77345a91';
const adminOk = (key) => {
  if (!key) return false;
  if (process.env.ADMIN_PASSWORD) return same(process.env.ADMIN_PASSWORD, key);
  return crypto.timingSafeEqual(Buffer.from(DEFAULT_ADMIN_SHA256, 'hex'), sha(key));
};

// A photo the browser has already shrunk to a JPEG: "data:image/jpeg;base64,...".
function photo(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 1000 || buf.length > LIMITS.photoBytes || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  return buf.toString('base64');
}

// Checks a submission. Returns { error } or { sub, photos }.
function check(input) {
  const b = input || {};
  if (b.website) return { error: 'spam' }; // hidden field that only bots fill in
  if (!codeOk(b.code)) return { error: 'code' };
  const title = clean(b.title, LIMITS.title).replace(/\n/g, ' ');
  const body = clean(b.body, LIMITS.body);
  const name = clean(b.name, LIMITS.name).replace(/\n/g, ' ');
  const contact = clean(b.contact, LIMITS.contact).replace(/\n/g, ' ');
  const place = clean(b.place, LIMITS.place).replace(/\n/g, ' ');
  const district = DISTRICTS.includes(b.district) ? b.district : '';
  if (title.length < 8) return { error: 'title' };
  if (body.length < LIMITS.minBody) return { error: 'body' };
  if (!district) return { error: 'district' };
  if (!name) return { error: 'name' };
  if (!/[0-9]{10}|@/.test(contact.replace(/[\s-]/g, ''))) return { error: 'contact' };
  if (!b.consent) return { error: 'consent' };
  const raw = Array.isArray(b.photos) ? b.photos.slice(0, LIMITS.photos) : [];
  const photos = raw.map(photo);
  if (photos.some((p) => !p)) return { error: 'photo' };
  const captions = raw.map((_, i) => clean(Array.isArray(b.captions) ? b.captions[i] : '', 160).replace(/\n/g, ' '));
  return {
    sub: {
      id: newId(), title, body, district, place, name, contact, captions, photos: photos.length,
      lang: isHindi(title + body) ? 'hi' : 'en', status: 'pending', created: new Date().toISOString(),
      code: codes().length ? String(b.code).trim().slice(0, 40) : '',
    },
    photos,
  };
}

// What readers see: never the contact details or the contributor code.
const publicView = (s) => ({
  id: s.id, title: s.title, body: s.body, lang: s.lang, district: s.district, districtHi: hiName(s.district), division: divisionOf(s.district),
  place: s.place, name: s.name, photos: s.photos, captions: s.captions || [], time: s.published || s.created,
});

async function limited(ip, f) {
  const hour = new Date().toISOString().slice(0, 13);
  if ((await store.incr(`rl:sub:${ip}:${hour}`, 3600, f)) > PER_IP_HOUR) return true;
  return (await store.incr(`rl:sub:${hour.slice(0, 10)}`, 86400, f)) > PER_DAY;
}

async function save(sub, photos, f) {
  for (let i = 0; i < photos.length; i++) await store.cmd(['SET', `img:${sub.id}:${i}`, photos[i]], f);
  await store.cmd(['SET', `sub:${sub.id}`, JSON.stringify(sub)], f);
  await store.cmd(['LPUSH', 'subs:pending', sub.id], f);
}

const get = (id, f) => store.getJson(`sub:${String(id).replace(/[^0-9a-f]/g, '')}`, f);
async function list(name, f, start = 0, stop = 49) {
  const ids = (await store.cmd(['LRANGE', `subs:${name}`, String(start), String(stop)], f)) || [];
  if (!ids.length) return [];
  const vals = (await store.cmd(['MGET', ...ids.map((i) => `sub:${i}`)], f)) || [];
  return vals.map((v) => { try { return JSON.parse(v); } catch { return null; } }).filter(Boolean);
}

async function remove(s, f) {
  for (let i = 0; i < (s.photos || 0); i++) await store.cmd(['DEL', `img:${s.id}:${i}`], f);
  await store.cmd(['DEL', `sub:${s.id}`], f);
  await store.cmd(['LREM', 'subs:pending', '0', s.id], f);
  await store.cmd(['LREM', 'subs:published', '0', s.id], f);
}

// Approve, with any edits the admin made to the title, text, district or place.
async function approve(s, edits, f) {
  const e = edits || {};
  const title = clean(e.title, LIMITS.title).replace(/\n/g, ' ');
  const body = clean(e.body, LIMITS.body);
  const out = { ...s, status: 'published', published: new Date().toISOString() };
  if (title) out.title = title;
  if (body) out.body = body;
  if (DISTRICTS.includes(e.district)) out.district = e.district;
  if (e.place !== undefined) out.place = clean(e.place, LIMITS.place).replace(/\n/g, ' ');
  out.lang = isHindi(out.title + out.body) ? 'hi' : 'en';
  await store.cmd(['SET', `sub:${s.id}`, JSON.stringify(out)], f);
  await store.cmd(['LREM', 'subs:pending', '0', s.id], f);
  await store.cmd(['LREM', 'subs:published', '0', s.id], f);
  await store.cmd(['LPUSH', 'subs:published', s.id], f);
  return out;
}

// Body of a JSON request, whether or not the platform parsed it already.
async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > 4.5e6) break; }
  try { return JSON.parse(raw); } catch { return {}; }
}
const ipOf = (req) => String(req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim().slice(0, 64);

module.exports = { LIMITS, DISTRICTS, districtList, check, publicView, limited, save, get, list, remove, approve, codes, codeOk, adminOk, readBody, ipOf, isHindi };
