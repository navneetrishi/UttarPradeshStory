const store = require('../lib/store');
const c = require('../lib/contrib');

// GET /api/image?id=<story id>-<n>  -> photo n of an approved contributor story.
// A pending story's photos are served only to the admin (header x-admin-key), for review.
module.exports = async (req, res) => {
  const m = /^([0-9a-f]{12})-([0-9])$/.exec(String(req.query?.id || ''));
  const no = (code) => { res.setHeader('Cache-Control', 'no-store'); res.status(code).end(); };
  if (!m || !store.enabled()) return no(404);
  const s = await c.get(m[1]);
  const admin = c.adminOk(req.headers['x-admin-key']);
  if (!s || Number(m[2]) >= (s.photos || 0) || (s.status !== 'published' && !admin)) return no(404);
  const b64 = await store.cmd(['GET', `img:${m[1]}:${m[2]}`]);
  if (!b64) return no(404);
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', s.status === 'published' && !admin ? 'public, max-age=86400, s-maxage=86400' : 'private, no-store');
  res.status(200).send(Buffer.from(b64, 'base64'));
};
