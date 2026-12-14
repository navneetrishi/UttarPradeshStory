const crypto = require('crypto');
const store = require('../lib/store');
const { writeStory } = require('../lib/writer');

// GET /api/story?id=…&lang=hi|en — the full on-site write-up of one story.
// Each story is written once by the free Gemini tier and kept for 30 days; later readers get the saved copy.
// Only stories from the latest /api/news list can be written, so the endpoint can't be used for other pages.
const DAY = 86400;
const DAILY_LIMIT = () => Number(process.env.GEMINI_DAILY_LIMIT) || 200;

module.exports = async (req, res) => {
  const id = String(req.query?.id || '').replace(/[^0-9a-f]/g, '').slice(0, 12);
  const lang = req.query?.lang === 'en' ? 'en' : 'hi';
  const send = (code, body, cache) => {
    res.setHeader('Cache-Control', cache || 'no-store');
    res.status(code).json(body);
  };
  if (!id) return send(400, { status: 'bad id' });
  if (!store.enabled()) return send(200, { status: 'summary', reason: 'no storage' });

  const key = `story:${lang}:${id}`;
  const saved = await store.getJson(key);
  if (saved) return send(200, { status: 'full', ...saved }, 's-maxage=86400, stale-while-revalidate=604800');

  const news = await store.getJson(`news:${lang}`);
  const item = news && [...(news.up || []), ...(news.positive || []), ...(news.national || [])].find((x) => x.id === id);
  if (!item) return send(404, { status: 'not found' });
  if (crypto.createHash('sha1').update(item.link).digest('hex').slice(0, 12) !== id) return send(404, { status: 'not found' });
  if (/news\.google\.com/.test(item.link)) return send(200, { status: 'summary', reason: 'source not readable' }, 's-maxage=3600');
  if (!process.env.GEMINI_API_KEY) return send(200, { status: 'summary', reason: 'no key' });

  // Skip stories that failed recently, stay under the daily free quota, and write each story once at a time.
  if (await store.getJson(`fail:${lang}:${id}`)) return send(200, { status: 'summary', reason: 'failed recently' }, 's-maxage=1800');
  const today = new Date().toISOString().slice(0, 10);
  if (!(await store.lock(`lock:${lang}:${id}`, 60))) return send(202, { status: 'writing' });
  if ((await store.incr(`count:${today}`, 2 * DAY)) > DAILY_LIMIT()) return send(200, { status: 'summary', reason: 'daily limit' }, 's-maxage=1800');

  let html = '';
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(item.link, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (news reader)' } });
    clearTimeout(timer);
    if (r.ok) html = (await r.text()).slice(0, 600000);
  } catch {}

  const out = await writeStory({ title: item.title, html, lang });
  if (out.error) {
    await store.setJson(`fail:${lang}:${id}`, { error: out.error }, out.error === 'quota' ? 1800 : 6 * 3600);
    return send(200, { status: 'summary', reason: out.error });
  }
  const story = { headline: out.headline, summary: out.summary, paragraphs: out.paragraphs, words: out.words, written: new Date().toISOString() };
  await store.setJson(key, story, 30 * DAY);
  return send(200, { status: 'full', ...story }, 's-maxage=86400, stale-while-revalidate=604800');
};
