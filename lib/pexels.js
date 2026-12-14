// Free Pexels photo search (https://www.pexels.com/api/): 200 searches an hour, 20,000 a month.
// Turned on by setting PEXELS_API_KEY in Vercel. One search per topic per refresh; stories on the
// same topic get different photos from that search, so the page doesn't repeat one picture.

async function searchPhotos(query, fetchImpl, key) {
  const params = new URLSearchParams({ query, per_page: '30', orientation: 'landscape', size: 'large' });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetchImpl(`https://api.pexels.com/v1/search?${params}`, { signal: ctl.signal, headers: { authorization: key } });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.photos || [])
      .filter((p) => p.width >= 1600 && p.src?.original)
      .map((p) => ({
        url: `${p.src.original}?auto=compress&cs=tinysrgb&w=1280&h=720&fit=crop`,
        credit: `${p.photographer || 'Pexels'} / Pexels`,
        page: p.url,
      }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// Returns a function that hands out a photo for a topic query, or null when there is no key or no result.
function photoPicker(fetchImpl, key = process.env.PEXELS_API_KEY) {
  const results = new Map();
  const used = new Map();
  return async (query) => {
    if (!key || !query) return null;
    if (!results.has(query)) results.set(query, searchPhotos(query, fetchImpl, key));
    const list = await results.get(query);
    if (!list.length) return null;
    const n = used.get(query) || 0;
    used.set(query, n + 1);
    return list[n % list.length];
  };
}

module.exports = { photoPicker, searchPhotos };
