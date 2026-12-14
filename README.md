# Uttar Pradesh Story

A news portal for Uttar Pradesh. It shows every story from the state's 75 districts, the top national headlines, and a separate section for good news from UP (Achhi Khabar).

## How it works

- `public/index.html` is the whole site: one page with no build step.
- `api/news.js` is a Vercel serverless function. It reads Google News RSS searches for UP, the national headlines feed, and searches for good news, then returns them as JSON at `/api/news`. Vercel caches the result for 6 hours.
- `lib/districts.js` lists all 75 districts by division and tags each story with its district.
- `lib/config.js` holds the feed list and the words that decide what counts as good news. Edit it to add sources or tune the filter.

Photos come from the publishers' own feeds (media:content, enclosures or images in the description). When a story arrives without one, the function reads the article's `og:image`. A story with no photo falls back to a drawn illustration in the good news section and to the Ganga panorama in the hero, and a photo that fails to load is swapped out the same way.

Headlines link to the original publishers; the site shows only the headline, photo, source and time.

## Hindi edition

The English / हिंदी button switches the whole page, including district names. The Hindi edition reads Hindi feeds (Amar Ujala's UP feed and Hindi Google News searches, in `config.hi`) from `/api/news?lang=hi`. The choice is remembered, and `?lang=hi` links straight to the Hindi page.

## Photos

Everything is free. Photos come from the publishers' feeds, or from the article's `og:image` where the link goes straight to the publisher. A story with no photo of its own shows a free Unsplash photo of its city or topic (Varanasi, Agra, Lucknow, Prayagraj, farming), labelled "Representative photo" / "प्रतीकात्मक तस्वीर". The list is `LIB` near the top of the script in `public/index.html`.

`lib/gnewsapi.js` can add the paid GNews API if a `GNEWS_API_KEY` is ever set in Vercel; without a key it does nothing.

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
