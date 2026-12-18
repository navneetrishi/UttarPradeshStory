// Tiny client for a free Upstash Redis database (Vercel → Storage → Upstash Redis), over its REST API.
// Vercel adds either KV_REST_API_URL/KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL/UPSTASH_REDIS_REST_TOKEN.
// Without them every call is a no-op and the site keeps working with short summaries.

// Vercel can also add these with a custom prefix (e.g. STORAGE_KV_REST_API_URL), so any prefix is accepted.
const envEnding = (...ends) => {
  for (const e of ends) if (process.env[e]) return process.env[e];
  const k = Object.keys(process.env).find((n) => ends.some((e) => n.endsWith('_' + e)) && process.env[n]);
  return k ? process.env[k] : '';
};
const url = () => envEnding('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
const token = () => envEnding('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
const enabled = () => !!(url() && token());

async function cmd(args, fetchImpl = fetch) {
  if (!enabled()) return null;
  try {
    const r = await fetchImpl(url(), {
      method: 'POST',
      headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!r.ok) return null;
    return (await r.json()).result ?? null;
  } catch {
    return null;
  }
}

const getJson = async (key, f) => {
  const v = await cmd(['GET', key], f);
  try { return v ? JSON.parse(v) : null; } catch { return null; }
};
const setJson = (key, value, seconds, f) => cmd(['SET', key, JSON.stringify(value), 'EX', String(seconds)], f);
// Returns true only for the first caller within `seconds`; used so one story is written once at a time.
const lock = async (key, seconds, f) => (await cmd(['SET', key, '1', 'NX', 'EX', String(seconds)], f)) === 'OK';
const incr = async (key, seconds, f) => {
  const n = await cmd(['INCR', key], f);
  if (n === 1) await cmd(['EXPIRE', key, String(seconds)], f);
  return n || 0;
};

module.exports = { enabled, cmd, getJson, setJson, lock, incr };
