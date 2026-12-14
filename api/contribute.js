const store = require('../lib/store');
const c = require('../lib/contrib');

// GET  /api/contribute  -> whether submissions are open, whether a contributor code is needed, and the district list.
// POST /api/contribute  -> a contributor's story (JSON). It is saved as "pending" and appears only after the admin approves it.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ open: store.enabled(), needsCode: c.codes().length > 0, districts: c.districtList(), limits: c.LIMITS });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!store.enabled()) return res.status(503).json({ error: 'closed' });

  const body = await c.readBody(req);
  if (await c.limited(c.ipOf(req))) return res.status(429).json({ error: 'busy' });
  const out = c.check(body);
  if (out.error === 'spam') return res.status(200).json({ ok: true }); // look accepted, save nothing
  if (out.error) return res.status(400).json({ error: out.error });
  await c.save(out.sub, out.photos);
  return res.status(200).json({ ok: true, id: out.sub.id });
};
