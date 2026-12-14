const store = require('../lib/store');
const c = require('../lib/contrib');

// POST /api/admin with header "x-admin-key: <ADMIN_PASSWORD>" and a JSON body:
//   { action: 'list' }                                   pending and published stories, contact details included
//   { action: 'approve', id, title?, body?, district?, place? }
//   { action: 'reject', id }      deletes a pending story and its photos
//   { action: 'unpublish', id }   takes a published story down and deletes it
// Wrong passwords are counted per address; after 10 in 15 minutes that address is locked out for the rest of the window.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.ADMIN_PASSWORD) return res.status(503).json({ error: 'no password set' });
  if (!store.enabled()) return res.status(503).json({ error: 'no storage' });

  const ip = c.ipOf(req);
  const slot = Math.floor(Date.now() / 900000);
  const fails = Number(await store.cmd(['GET', `rl:adm:${ip}:${slot}`])) || 0;
  if (fails >= 10) return res.status(429).json({ error: 'locked' });
  if (!c.adminOk(req.headers['x-admin-key'])) {
    await store.incr(`rl:adm:${ip}:${slot}`, 900);
    return res.status(401).json({ error: 'password' });
  }

  const b = await c.readBody(req);
  if (b.action === 'list') {
    const [pending, published] = await Promise.all([c.list('pending'), c.list('published', undefined, 0, 99)]);
    return res.status(200).json({ pending, published, needsCode: c.codes().length > 0 });
  }
  const s = await c.get(b.id || '');
  if (!s) return res.status(404).json({ error: 'not found' });
  if (b.action === 'approve') return res.status(200).json({ ok: true, story: await c.approve(s, b) });
  if (b.action === 'reject' || b.action === 'unpublish') { await c.remove(s); return res.status(200).json({ ok: true }); }
  return res.status(400).json({ error: 'action' });
};
