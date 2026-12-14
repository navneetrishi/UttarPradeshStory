const { buildNews } = require('../lib/news');

// GET /api/news — UP stories, national headlines and good news, as JSON.
// Vercel's edge cache keeps a copy for 10 minutes and serves the old copy while it refreshes.
module.exports = async (req, res) => {
  try {
    const data = await buildNews();
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    res.status(200).json(data);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'Could not load news feeds' });
  }
};
