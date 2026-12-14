const { buildNews } = require('../lib/news');

// GET /api/news (English) or /api/news?lang=hi (Hindi) — UP stories, national headlines and good news, as JSON.
// Vercel's edge cache keeps a copy for 6 hours, then serves the old copy while it fetches a fresh one.
module.exports = async (req, res) => {
  try {
    const lang = String(req.query?.lang || '') === 'hi' ? 'hi' : 'en';
    const data = await buildNews(fetch, lang);
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'Could not load news feeds' });
  }
};
