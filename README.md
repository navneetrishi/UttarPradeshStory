# Uttar Pradesh Story

A news portal for Uttar Pradesh. It shows every story from the state's 75 districts, the top national headlines, and a separate section for good news from UP (Achhi Khabar).

## How it works

- `public/index.html` is the whole site: one page with no build step.
- `api/news.js` is a Vercel serverless function. It reads Google News RSS searches for UP, the national headlines feed, and searches for good news, then returns them as JSON at `/api/news`. Vercel caches the result for 10 minutes.
- `lib/districts.js` lists all 75 districts by division and tags each story with its district.
- `lib/config.js` holds the feed list and the words that decide what counts as good news. Edit it to add sources or tune the filter.

Photos come from the publishers' own feeds (media:content, enclosures or images in the description). When a story arrives without one, the function reads the article's `og:image`. A story with no photo falls back to a drawn illustration in the good news section and to the Ganga panorama in the hero, and a photo that fails to load is swapped out the same way.

Headlines link to the original publishers; the site shows only the headline, photo, source and time.

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import this repo.
2. Keep the framework preset as **Other**. No build command or environment variables are needed.
3. Deploy. To use your own domain, open the project's **Settings → Domains** and add it, then set the DNS records Vercel shows.

## Run the tests

```
npm test
```
