const store = require('../lib/store');
const c = require('../lib/contrib');

// GET /api/stories          -> approved contributor stories, newest first (no contact details)
// GET /api/stories?id=<id>  -> one approved story
module.exports = async (req, res) => {
  const send = (code, body, cache) => { res.setHeader('Cache-Control', cache || 'no-store'); res.status(code).json(body); };
  if (!store.enabled()) return send(200, { stories: [] }, 's-maxage=300');
  const id = String(req.query?.id || '').replace(/[^0-9a-f]/g, '').slice(0, 12);
  if (id) {
    const s = await c.get(id);
    if (!s || s.status !== 'published') return send(404, { error: 'not found' }, 's-maxage=60');
    return send(200, { story: c.publicView(s) }, 's-maxage=300, stale-while-revalidate=3600');
  }
  const list = await c.list('published', undefined, 0, 29);
  return send(200, { stories: list.filter((s) => s.status === 'published').map(c.publicView) }, 's-maxage=120, stale-while-revalidate=600');
};
