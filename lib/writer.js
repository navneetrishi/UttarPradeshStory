// Writes an original 200-400 word report from a publisher's article, using Google's free Gemini API tier.
// The model is told to use only the facts in the source and to write in its own words; the full source
// text is never published. Set GEMINI_API_KEY in Vercel (free key from Google AI Studio).

const MODELS = () => (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ['gemini-3.5-flash-lite', 'gemini-3.6-flash']);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) =>
  String(s || '')
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) =>
      e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m,
    )
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const words = (t) => String(t || '').split(/\s+/).filter(Boolean).length;

// The article's text: JSON-LD articleBody when the page has it, otherwise its longer <p> paragraphs.
function extractArticle(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const stack = [JSON.parse(m[1].trim())];
      while (stack.length) {
        const o = stack.pop();
        if (!o || typeof o !== 'object') continue;
        if (typeof o.articleBody === 'string' && words(o.articleBody) > 80) return decode(o.articleBody).slice(0, 9000);
        for (const v of Object.values(o)) if (v && typeof v === 'object') stack.push(v);
      }
    } catch {}
  }
  const paras = [...html.replace(/<(script|style|nav|footer|aside)[\s\S]*?<\/\1>/gi, ' ').matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => decode(m[1]))
    .filter((p) => words(p) >= 12 && !/(copyright|all rights reserved|subscribe|download the app|follow us|also read|यह भी पढ़ें|ये भी पढ़ें)/i.test(p));
  return paras.join('\n').slice(0, 9000);
}

function prompt({ title, source, lang }) {
  const language = lang === 'hi' ? 'Hindi (Devanagari script, simple everyday news Hindi)' : 'English (Indian English news style)';
  return `You are a news writer for "Uttar Pradesh Story", a news site about Uttar Pradesh, India.
Write an original news report in ${language}, 200 to 400 words, based ONLY on the facts in the source article below.

Rules:
- Use only facts stated in the source: names, places, numbers, dates, quotes. Never add facts, numbers, quotes or background that are not in the source.
- Write in your own words and your own sentence structure. Do not copy sentences or phrases from the source.
- If you quote someone, quote only words the source attributes to them, and say who said it.
- Neutral, factual tone. No opinion, no headlines in capitals, no emojis, no mention of the source publication.
- 4 to 6 short paragraphs. Most important facts first.
- Also write a fresh headline in ${lang === 'hi' ? 'Hindi' : 'English'} (under 14 words) and a one-sentence summary.
- If the source does not have enough facts for 200 words, write a shorter accurate report instead of padding.

Return JSON only: {"headline": string, "summary": string, "paragraphs": [string, ...]}

Source headline: ${title}
Source article:
"""
${source}
"""`;
}

async function callGemini(text, fetchImpl, key) {
  for (const model of MODELS()) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { temperature: 0.4, responseMimeType: 'application/json', maxOutputTokens: 2048 },
        }),
      });
      if (r.status === 404) continue; // model name not available: try the next one
      if (!r.ok) return { error: r.status === 429 ? 'quota' : `http ${r.status}` };
      const data = await r.json();
      const out = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      return { text: out, model };
    } catch (e) {
      return { error: 'network' };
    } finally {
      clearTimeout(timer);
    }
  }
  return { error: 'no model' };
}

// Returns { headline, summary, paragraphs, words, model } or { error }.
async function writeStory({ title, html, lang }, fetchImpl = fetch, key = process.env.GEMINI_API_KEY) {
  if (!key) return { error: 'no key' };
  const source = extractArticle(html || '');
  if (words(source) < 120) return { error: 'source too short' };
  const res = await callGemini(prompt({ title, source, lang }), fetchImpl, key);
  if (res.error) return res;
  let j;
  try {
    j = JSON.parse(res.text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    return { error: 'bad json' };
  }
  const paragraphs = (Array.isArray(j.paragraphs) ? j.paragraphs : []).map((p) => String(p).trim()).filter(Boolean);
  const n = words(paragraphs.join(' '));
  if (n < 120 || n > 520) return { error: `length ${n}` };
  return { headline: String(j.headline || title).trim(), summary: String(j.summary || '').trim(), paragraphs, words: n, model: res.model };
}

module.exports = { writeStory, extractArticle, prompt, words };
