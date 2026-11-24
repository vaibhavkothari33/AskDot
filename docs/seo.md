# SEO and sharing

What is in place, how to check it, and what you must configure before launch.

## Before launch (required)

Set `NEXT_PUBLIC_APP_URL` to the real public address, for example `https://pebble.example`, with no path. Canonical links, `robots.txt`, `sitemap.xml` and the social preview address are all built from it. If it is missing they point at `http://localhost:3000`, which is wrong for search engines. Rebuild after changing it (it is read at build time).

## What search engines get

| Item                  | Where                                              | Notes                                                                                                                                      |
| --------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Title and description | `lib/seo.ts`, `app/layout.tsx`, `app/page.tsx`     | About 55 and 150 characters, so they fit a result. Tests enforce the lengths.                                                              |
| Canonical link        | landing page                                       | One address per page.                                                                                                                      |
| One clean `<h1>`      | `components/marketing/orbit/assemble-headline.tsx` | Plain text. The animated copy next to it is decoration, so the heading is never split into letters.                                        |
| Share image           | `app/opengraph-image.tsx`                          | 1200 x 630, generated, used by Open Graph and Twitter cards.                                                                               |
| Structured data       | landing page, `lib/seo.ts`                         | WebSite, SoftwareApplication and FAQPage. The FAQ entries are the visible FAQ section, from one source. No price or rating is claimed.     |
| `robots.txt`          | `app/robots.ts`                                    | Public pages open. `/api/`, `/auth/`, `/dashboard`, `/admin`, `/onboarding` closed.                                                        |
| `sitemap.xml`         | `app/sitemap.ts`                                   | The landing page only. No faked dates.                                                                                                     |
| Private pages         | layouts and `next.config.ts`                       | `noindex, nofollow` as a meta tag and as an `X-Robots-Tag` header, so APIs and the app can never be indexed. Sign-in is `noindex, follow`. |
| Phone settings        | `app/layout.tsx`                                   | `viewport` and a browser bar colour for light and dark.                                                                                    |

The landing page keeps its paragraph, search and buttons visible from the first paint. Only the headline animates, because the largest piece of text on screen is what Google measures for loading speed (LCP), and hiding it until a script runs would make the page look slower to search engines.

## How to check

- `npm test` runs `tests/seo.test.ts` (title lengths, structured data matches the page, robots, sitemap, escaping).
- Open `/robots.txt`, `/sitemap.xml` and `/opengraph-image` in a browser.
- View the page source of `/` and look for the title, `canonical`, `og:` tags and the `ld+json` script.
- After deploying: Google's Rich Results Test (FAQ) and a share preview (paste the link into a chat app).

## Not done yet (worth doing)

- Register the site in Google Search Console and submit the sitemap.
- A real logo and favicon set (the current mark is provisional), and a branded share image once the name is final.
- Privacy policy and terms pages (also needed for Google sign-in verification and for trust).
- A pricing page once prices are decided. When it exists, add it to the sitemap and add `offers` to the structured data.
- More public pages (guides for specific businesses) if organic search is a goal: one landing page can only rank for so many searches.
