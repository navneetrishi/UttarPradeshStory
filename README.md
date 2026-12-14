# Uttar Pradesh Story

A news portal for Uttar Pradesh. It shows every story from the state's 75 districts, the top national headlines, and a separate section for good news from UP (Achhi Khabar).

## How it works

- `public/index.html` is the whole site: one page with no build step.
- `api/news.js` is a Vercel serverless function. It reads Google News RSS searches for UP, the national headlines feed, and searches for good news, then returns them as JSON at `/api/news`. Vercel caches the result for 6 hours.
- `lib/districts.js` lists all 75 districts by division and tags each story with its district.
- `lib/config.js` holds the feed list and the words that decide what counts as good news. Edit it to add sources or tune the filter.

Photos come from the publishers' own feeds (media:content, enclosures or images in the description). When a story arrives without one, the function reads the article's `og:image`. A story with no photo falls back to a drawn illustration in the good news section and to the Ganga panorama in the hero, and a photo that fails to load is swapped out the same way.

Headlines link to the original publishers; the site shows only the headline, photo, source and time.

## Photos for every story (GNews API)

Google News RSS doesn't include photos, so the site can also use the [GNews API](https://gnews.io), which returns a photo with each article. To turn it on, add these in Vercel under **Settings → Environment Variables**, then redeploy:

- `GNEWS_API_KEY`: your GNews API key.
- `GNEWS_MAX`: articles per query. Use `25` on the Essential plan; leave it out on the free plan (10).

Each refresh makes about 6 GNews requests. The free plan delays articles by 12 hours and is for non-commercial use only; Essential (€49.99/month) is real-time and allows commercial use.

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
