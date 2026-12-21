# Uttar Pradesh Story

A news portal for Uttar Pradesh. It shows every story from the state's 75 districts, the top national headlines, and a separate section for good news from UP (Achhi Khabar).

## How it works

Uttar Pradesh Story writes its own news. Every headline opens our own article (200-300 words, in Hindi and English) at `/news/<id>`; nothing sends readers to another news portal.

- **News desk (every 6 hours, free).** A scheduled Claude task on Navneet's Claude plan follows [WRITING.md](WRITING.md): it researches the latest UP news, the day's top national news and good news from UP, and writes 20-25 original articles per run into `inbox/`. No API key or paid service is used.
- **Publishing.** The "Publish articles" GitHub workflow (`.github/workflows/publish.yml`) runs `scripts/publish.js`, which checks each draft (length, district, no links, no repeats), writes a static page per article in `public/news/`, the home page list `public/articles.json` and `public/sitemap.xml`, and keeps the full record with sources in `data/articles.json`. Vercel deploys the push to main in about a minute. `node scripts/publish.js --check` validates drafts without publishing.
- **Editors' articles.** Reporters and editors write at `/contribute`; the admin approves at `/admin` and the article goes straight into the main feed with the writer's byline (see "Editors' articles" below).
- `public/index.html` is the home page, `public/article.js` adds photos, related articles and the language switch to article pages, and `public/common.js` and `public/site.css` are shared.
- `api/news.js` still reads public RSS feeds for UP headlines, but only as a list of leads for the news desk; it is not shown on the site.

## Hindi edition

The English / हिंदी button switches the whole page, including district names. The Hindi edition reads Hindi feeds (Amar Ujala's UP feed and Hindi Google News searches, in `config.hi`) from `/api/news?lang=hi`. The choice is remembered, and `?lang=hi` links straight to the Hindi page.

## Photos

**The desk's own articles** get the real photo of their event: when `scripts/publish.js` runs (in the "Publish articles" workflow), `scripts/photos.js` opens each new article's source pages and takes the first main photo (`og:image`, `twitter:image` or the JSON-LD image) that loads without a Referer, is at least 600 px wide and landscape, and is not a logo or a picture another article already uses. The site shows it with `referrerpolicy="no-referrer"`; if it ever stops loading, the page swaps in a labelled representative photo. Running the workflow by hand ("Run workflow") retries every article that still has no photo.

Everything is free, and every photo is checked for sharpness. `lib/images.js` asks publisher CDNs for their large version, reads each photo's real size from its first bytes, and drops anything under 800×400 px; the home page's main story needs a photo at least 1200 px wide. Photos come from the publishers' feeds, or from the article's `og:image` where the link goes straight to the publisher (that page's `og:description` also gives the short summary). A story with no photo of its own shows a free Unsplash photo of its city or topic (Varanasi, Agra, Lucknow, Prayagraj, farming), labelled "Representative photo" / "प्रतीकात्मक तस्वीर". The list is `LIB` near the top of the script in `public/index.html`.

**Relevant photos (free Pexels key).** `lib/topics.js` works out each story's subject from its headline, in Hindi or English (police, court, exams, schools, hospitals, trains, roads, fog, farming, cricket, festivals and more). If a story has no sharp photo of its own and `PEXELS_API_KEY` is set in Vercel, it gets a free [Pexels](https://www.pexels.com/api/) photo of that subject, labelled representative and credited to the photographer. One search per subject per refresh keeps well inside Pexels' free 200 an hour.

`lib/gnewsapi.js` can add the paid GNews API if a `GNEWS_API_KEY` is ever set in Vercel; without a key it does nothing.

## Refresh

The news desk publishes every 6 hours (5:23, 11:23, 17:23, 23:23 IST). An open home page checks for new articles every 30 minutes.

Old notes on the feed cache: 
The news is fetched again every 6 hours (`s-maxage` in `api/news.js`), and an open page reloads it on the same schedule (`setInterval` at the end of `public/index.html`).

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import this repo.
2. Keep the framework preset as **Other**. No build command or environment variables are needed.
3. Deploy. To use your own domain, open the project's **Settings → Domains** and add it, then set the DNS records Vercel shows.

## Run the tests

```
npm test
```

## Editors' articles

Contributors can send their own UP stories with photos from **/contribute**. Nothing they send appears until the editor approves it at **/admin**. Contributors can only send stories: they can't see other submissions, edit the site, or reach the admin page without the admin password.

- `/contribute`: headline, district, town or village, the story (Hindi or English), up to 4 photos with captions, name and phone or email. Photos are shrunk in the browser to about 1600 px. The name is shown with the story; the phone or email is only ever shown to the editor.
- `/admin`: sign in with the admin password, read each story with its photos and contact details, fix the headline, text, district or place, then **Approve and publish** or **Reject and delete**. Published stories can be taken down from the same page.
- Approved articles appear in the main "उत्तर प्रदेश" feed on the home page (both editions, in the language they were written in) with the writer's name, and on their own page, `/contributed?id=…`.

Set up (all free):
1. Connect **Upstash Redis** from Vercel → Storage (the same free database the full stories use). Stories and photos are kept there. The free plan holds 256 MB, about 600 to 800 stories with photos; rejected stories are deleted straight away.
2. The admin page works straight away with the password given to the editor privately (only its SHA-256 hash is in `lib/contrib.js`). To change it, add `ADMIN_PASSWORD` in Vercel → Settings → Environment Variables; that replaces the built-in one.
3. Optional but recommended: add `CONTRIBUTOR_CODES`, a comma-separated list such as `ramesh-4821,sita-7730`, one per contributor. Each contributor gets the link `https://www.uttarpradeshstory.com/contribute?code=their-code`. Without codes, anyone who finds `/contribute` can send a story (it still waits for approval). To stop one contributor, delete their code and redeploy.
4. Redeploy.

Spam protection: a hidden field that only bots fill in, at most 5 stories an hour from one address and 100 a day in total, and size checks on every field and photo. Ten wrong admin passwords from one address lock it out for 15 minutes.

Code: `lib/contrib.js` (checks and storage), `api/contribute.js`, `api/admin.js`, `api/stories.js`, `api/image.js`, and `public/contribute.html`, `admin.html`, `contributed.html`, `contrib-*.js`, `contrib.css`.
