// GNews API (https://gnews.io): news search that returns a photo with each article.
// Optional and paid for real-time use; turned on only by setting GNEWS_API_KEY in Vercel. Without a key this returns nothing and the RSS feeds carry on alone.
// Each refresh uses one request per query below (about 6), well inside the daily limits.

const BASE = 'https://gnews.io/api/v4';

const QUERIES = {
  up: [
    { path: 'search', q: '"Uttar Pradesh"' },
    { path: 'search', q: 'Lucknow OR Kanpur OR Varanasi OR Prayagraj OR Agra' },
    { path: 'search', q: 'Gorakhpur OR Meerut OR Ayodhya OR Noida OR Ghaziabad' },
    { path: 'search', q: 'Bareilly OR Aligarh OR Moradabad OR Jhansi OR Mathura' },
  ],
  national: [{ path: 'top-headlines', category: 'nation' }],
  positive: [{ path: 'search', q: '"Uttar Pradesh" AND (award OR wins OR inspiring OR success OR initiative)' }],
};

const QUERIES_HI = {
  up: [{ path: 'search', q: '"उत्तर प्रदेश"' }, { path: 'search', q: 'लखनऊ OR कानपुर OR वाराणसी OR प्रयागराज OR आगरा' }],
  national: [{ path: 'top-headlines', category: 'nation' }],
  positive: [],
};

function toItem(a) {
  const image = typeof a.image === 'string' && /^https?:\/\//.test(a.image) ? a.image.replace(/^http:\/\//, 'https://') : '';
  return {
    title: String(a.title || '').trim(),
    link: String(a.url || ''),
    source: String(a.source?.name || ''),
    image,
    summary: String(a.description || '').trim().slice(0, 260),
    time: a.publishedAt ? new Date(a.publishedAt).toISOString() : null,
  };
}

async function run(query, key, fetchImpl, max, lang = 'en') {
  const params = new URLSearchParams({ lang, country: 'in', max: String(max), apikey: key });
  if (query.q) params.set('q', query.q);
  if (query.category) params.set('category', query.category);
  if (query.path === 'search') params.set('sortby', 'publishedAt');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetchImpl(`${BASE}/${query.path}?${params}`, { signal: ctl.signal });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.articles || []).map(toItem).filter((i) => i.title && /^https?:\/\//.test(i.link));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// Returns { up, national, positive } lists of items, empty when no key is set.
async function fetchGnews(fetchImpl, key = process.env.GNEWS_API_KEY, max = Number(process.env.GNEWS_MAX) || 10, lang = 'en') {
  const empty = { up: [], national: [], positive: [] };
  if (!key) return empty;
  const out = {};
  await Promise.all(
    Object.entries(lang === 'hi' ? QUERIES_HI : QUERIES).map(async ([k, list]) => {
      out[k] = (await Promise.all(list.map((q) => run(q, key, fetchImpl, max, lang)))).flat();
    }),
  );
  return { ...empty, ...out };
}

module.exports = { fetchGnews, QUERIES };
