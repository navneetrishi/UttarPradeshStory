# News desk playbook (every 6 hours)

Uttar Pradesh Story writes its own news. Nothing on the site links readers away to another news portal.
A scheduled Claude task runs this playbook every 6 hours (5:23, 11:23, 17:23 and 23:23 IST) on Navneet's
Claude plan: no API key, nothing paid. Each run publishes **20-25 new articles**. Follow it exactly; do not ask
questions, nobody is watching the run.

## 1. Get the latest edition
- `git fetch origin main && git checkout -B <your working branch> origin/main`
- Read the headlines and times in `data/articles.json` (newest first). Do not repeat a story published in the last
  48 hours unless there is a real new development (then the headline says what is new).

## 2. Find the news
- WebSearch (mode "extended") for Uttar Pradesh news from the last 6-12 hours. Search in Hindi and English:
  "उत्तर प्रदेश समाचार <today's date>", "यूपी न्यूज़ आज", division and district names ("गोरखपुर खबर", "Meerut news
  today"), "Yogi Adityanath", "UP Police", "UP cabinet decision", "UPSSSC / UP Board", "Lucknow High Court".
  Rotate through the 18 divisions (`lib/districts.js`) so every part of the state is covered over the day.
- Also search for the day's top national news (India) and for good news from UP: achievers, villages, farmers,
  schools, sport, start-ups, rescues, honours.
- `https://www.uttarpradeshstory.com/api/news?lang=hi` (WebFetch) lists the latest UP headlines from public
  feeds. Use it only as a list of leads to research; it is not shown on the site.
- **Check dates.** Search often returns old items. Use only events from the last ~24 hours, preferably since the
  previous run.

## 3. The mix for 20-25 articles
- About 15 UP articles (`"section": "up"`), spread across divisions; crime, civic issues, politics, courts,
  education, jobs, health, farming, weather, roads and transport, religion and culture, business.
- 4-5 top national stories (`"section": "national"`): only the day's biggest news for readers in UP.
- 3-4 good news stories from UP (`"section": "up", "positive": true`).
- Give each an honest `importance` 1-5 (5 only for the day's biggest UP story).

## 4. Write each article
Each article is written from facts gathered across 2-4 sources, in our own words. Never copy or closely
paraphrase another outlet's sentences; never translate one article line by line.
- **Hindi first** (`"hi"`), then English (`"en"`): each **200-300 words** (the publisher rejects under 170 or over
  360), 3-5 short paragraphs, the most important facts first (who, what, where, when), then background and what
  happens next.
- Simple everyday Hindi, as people speak in UP: "पुलिस ने बताया", "जिलाधिकारी ने कहा"; avoid heavy Sanskrit words
  and English words where a common Hindi one exists. Write the Hindi from the meaning, not as a translation.
- Headlines: 8-12 words, specific (place + what happened). Summary: one sentence that adds to the headline.
- Attribute every claim: "पुलिस के मुताबिक", "according to the district administration". Allegations stay
  allegations ("आरोप है"). Quote only words a source reports someone said.
- No links, outlet names or "source:" lines in the text; put 2-4 source URLs in `sources` (kept for corrections,
  never shown).
- Never name victims of sexual crimes or minors in crime stories. No caste or religion of accused or victims
  unless it is the heart of an official action. No graphic detail. Neutral on parties: report what each side says.
- `district`: the English district name from `lib/districts.js` (e.g. "Gautam Buddh Nagar" for Noida,
  "Prayagraj", "Kanpur Nagar"); "" for a statewide story; leave it out for national stories.
- `category`: a short English label (Crime, Politics, Courts, Education, Jobs, Health, Farming, Weather,
  Transport, Religion, Business, Sports, Achievers, Civic).
- Photo: every article gets a real photo of its own event. The publisher does this by itself: it opens the
  `sources` pages and takes the main photo (og:image) of the first one that has a good, wide picture, so always
  list the 2-4 article pages you read (real article URLs, not search or Google News links). If you saw a better
  photo of this exact event, person or place on one of those pages, put its direct https image URL in
  `"photo": {"url": "https://...jpg", "caption": "..."}`. Never use a site logo, a stock or AI picture, or a photo
  of a different event. Only when no source has a photo does the site fall back to a labelled representative photo.

Format (one file can hold a list):
```json
[{"section": "up", "district": "Varanasi", "category": "Civic", "importance": 3,
  "hi": {"headline": "...", "summary": "...", "body": ["...", "..."]},
  "en": {"headline": "...", "summary": "...", "body": ["...", "..."]},
  "sources": [{"name": "Outlet: page title", "url": "https://..."}]}]
```

## 5. Publish
- Save drafts as `inbox/desk-<YYYYMMDD-HHMM>-<n>.json` (5-6 articles per file).
- Check them: `node scripts/publish.js --check` must say every draft is ok. Fix and re-check any reject.
- Commit only the `inbox/` files and push to your working branch (any `claude/...` branch). The "Publish
  articles" GitHub workflow copies them to main, builds the article pages, and Vercel deploys the site in about
  a minute.
- Check `data/publish-log.json` on origin/main (last entry): `written` lists published articles, `errors` the
  rejects. Send a fixed copy of a rejected article as a new inbox file.

## 6. Report
End with one short line: how many articles were published, any rejects, and the run's time in IST.

## Editors' articles
Reporters and editors write at `/contribute` (with their contributor code); the admin approves at `/admin` and the
article goes live in the main feed straight away (needs the free Upstash Redis database; see README).
