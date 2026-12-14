# Uttar Pradesh Story

A news portal for Uttar Pradesh. It shows every story from the state's 75 districts, the top national headlines, and a separate section for good news from UP (Achhi Khabar).

## How it works

- `public/index.html` is the home page and `public/story.html` is the page for each story (`/story?id=…`), with `public/common.js` and `public/site.css` shared by both. No build step.
- Every headline opens on this site: the story page shows a large photo, the headline, a short summary and related UP stories, with a small "Read the full story" credit link to the publisher at the bottom. Full article text is never copied.
- `api/news.js` is a Vercel serverless function. It reads Google News RSS searches for UP, the national headlines feed, and searches for good news, then returns them as JSON at `/api/news`. Vercel caches the result for 6 hours.
- `lib/districts.js` lists all 75 districts by division and tags each story with its district.
- `lib/config.js` holds the feed list and the words that decide what counts as good news. Edit it to add sources or tune the filter.

Photos come from the publishers' own feeds (media:content, enclosures or images in the description). When a story arrives without one, the function reads the article's `og:image`. A story with no photo falls back to a drawn illustration in the good news section and to the Ganga panorama in the hero, and a photo that fails to load is swapped out the same way.

Headlines link to the original publishers; the site shows only the headline, photo, source and time.

## Hindi edition

The English / हिंदी button switches the whole page, including district names. The Hindi edition reads Hindi feeds (Amar Ujala's UP feed and Hindi Google News searches, in `config.hi`) from `/api/news?lang=hi`. The choice is remembered, and `?lang=hi` links straight to the Hindi page.

## Photos

Everything is free, and every photo is checked for sharpness. `lib/images.js` asks publisher CDNs for their large version, reads each photo's real size from its first bytes, and drops anything under 800×400 px; the home page's main story needs a photo at least 1200 px wide. Photos come from the publishers' feeds, or from the article's `og:image` where the link goes straight to the publisher (that page's `og:description` also gives the short summary). A story with no photo of its own shows a free Unsplash photo of its city or topic (Varanasi, Agra, Lucknow, Prayagraj, farming), labelled "Representative photo" / "प्रतीकात्मक तस्वीर". The list is `LIB` near the top of the script in `public/index.html`.

**Relevant photos (free Pexels key).** `lib/topics.js` works out each story's subject from its headline, in Hindi or English (police, court, exams, schools, hospitals, trains, roads, fog, farming, cricket, festivals and more). If a story has no sharp photo of its own and `PEXELS_API_KEY` is set in Vercel, it gets a free [Pexels](https://www.pexels.com/api/) photo of that subject, labelled representative and credited to the photographer. One search per subject per refresh keeps well inside Pexels' free 200 an hour.

`lib/gnewsapi.js` can add the paid GNews API if a `GNEWS_API_KEY` is ever set in Vercel; without a key it does nothing.

## Full stories on the site (free Gemini tier)

When a reader opens a story, `/api/story` writes an original 200 to 400 word report from the publisher's article with Google's free Gemini API, saves it for 30 days, and shows it on the story page. Later readers get the saved copy, so each story is written only once. The model is told to use only the facts in the article and to write in its own words; the publisher's text itself is never shown. A small "Based on reporting by" link stays at the bottom.

Set up (all free):
1. Get an API key at [Google AI Studio](https://aistudio.google.com/apikey) and add it in Vercel as `GEMINI_API_KEY`.
2. In Vercel, open **Storage → Create → Upstash Redis** (free plan) and connect it to this project. Vercel adds the connection settings itself.
3. Redeploy.

Limits: the free tier allows a limited number of requests a day. `GEMINI_DAILY_LIMIT` (default 200) stops writing for the day before that; until the next day, new stories show their summary. Stories that come through Google News links can't be read, so they keep their summary. `GEMINI_MODEL` picks another model if the default stops being available. Google may use free-tier requests to improve its products; only public news text is sent.

## Refresh

The news is fetched again every 6 hours (`s-maxage` in `api/news.js`), and an open page reloads it on the same schedule (`setInterval` at the end of `public/index.html`).

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import this repo.
2. Keep the framework preset as **Other**. No build command or environment variables are needed.
3. Deploy. To use your own domain, open the project's **Settings → Domains** and add it, then set the DNS records Vercel shows.

## Run the tests

```
npm test
```

## Readers' stories (contributors)

Contributors can send their own UP stories with photos from **/contribute**. Nothing they send appears until the editor approves it at **/admin**. Contributors can only send stories: they can't see other submissions, edit the site, or reach the admin page without the admin password.

- `/contribute`: headline, district, town or village, the story (Hindi or English), up to 4 photos with captions, name and phone or email. Photos are shrunk in the browser to about 1600 px. The name is shown with the story; the phone or email is only ever shown to the editor.
- `/admin`: sign in with the admin password, read each story with its photos and contact details, fix the headline, text, district or place, then **Approve and publish** or **Reject and delete**. Published stories can be taken down from the same page.
- Approved stories appear in the "आपकी कहानी · Readers' stories" band on the home page (both editions, in the language they were written in) and on their own page, `/contributed?id=…`.

Set up (all free):
1. Connect **Upstash Redis** from Vercel → Storage (the same free database the full stories use). Stories and photos are kept there. The free plan holds 256 MB, about 600 to 800 stories with photos; rejected stories are deleted straight away.
2. The admin page works straight away with the password given to the editor privately (only its SHA-256 hash is in `lib/contrib.js`). To change it, add `ADMIN_PASSWORD` in Vercel → Settings → Environment Variables; that replaces the built-in one.
3. Optional but recommended: add `CONTRIBUTOR_CODES`, a comma-separated list such as `ramesh-4821,sita-7730`, one per contributor. Each contributor gets the link `https://www.uttarpradeshstory.com/contribute?code=their-code`. Without codes, anyone who finds `/contribute` can send a story (it still waits for approval). To stop one contributor, delete their code and redeploy.
4. Redeploy.

Spam protection: a hidden field that only bots fill in, at most 5 stories an hour from one address and 100 a day in total, and size checks on every field and photo. Ten wrong admin passwords from one address lock it out for 15 minutes.

Code: `lib/contrib.js` (checks and storage), `api/contribute.js`, `api/admin.js`, `api/stories.js`, `api/image.js`, and `public/contribute.html`, `admin.html`, `contributed.html`, `contrib-*.js`, `contrib.css`.
