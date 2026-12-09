# SEO status — frisco.sk

Last updated: 2026-10-15

## Current state (live)

- Canonical host is `https://www.frisco.sk` (`SITE_URL` in `src/config/seo.ts`). `frisco.sk` and `http://` redirect there with permanent 308s (set in Vercel → Domains).
- `npm run seo:check` against the live site: **0 errors, 16 warnings** (all warnings are long EN/DE listing titles, see below).
- Search Console: `https://www.frisco.sk/sitemap.xml` submitted 2026-10-15 → "Úspech", 21 pages (7 static + 14 listings). A stray `sitemap.xml/` entry (trailing slash, fails) can be deleted there.

## The SEO check

`scripts/seo-check.mjs` crawls every sitemap URL in sk/en/de, reading the raw server HTML the way a crawler does.

```bash
npm run build && npm run start -- -p 3457   # local, in another terminal
npm run seo:check                           # defaults to http://localhost:3457
npm run seo:check -- https://www.frisco.sk  # production
SEO_VERBOSE=1 npm run seo:check             # list every issue, not 3 per type
```

**Errors** (non-zero exit): robots/sitemap problems, non-200 or redirecting pages and internal links, a canonical that is missing or doesn't point to the page itself, hreflang without a self-reference or return tags, h1 count ≠ 1, missing or duplicate titles and descriptions, the brand twice in a title, invalid JSON-LD, og:image or schema image URLs that don't return 200, `<img>` without alt, and orphan pages.
**Warnings**: title > 65 chars, description outside 70–170 chars, missing og tags, og:url ≠ canonical.

GitHub Action `.github/workflows/seo-check.yml` runs it against production after every successful Vercel production deploy, every Monday at 06:00 UTC, and on demand (Actions → SEO check → Run workflow). A failing run = something regressed.

If `SITE_URL` ever changes, update the constant at the top of `scripts/seo-check.mjs` too.

## What was fixed (commits a9200d6, ac6ac8b)

- Sitemap listings query used `status = 'active'` but the column is an integer (1) → sitemap had 0 listings.
- Listing cards were `onClick` + `router.push` → now real `<Link href>` anchors.
- Listing detail pages and `/ponuka` render server-side (React Query prefetch + `HydrationBoundary`), so the h1, description, price and card links are in the HTML.
- One h1 per page (the mobile hero uses `role="heading" aria-level={1}`, because the desktop hero holds the real `<h1>`).
- `buildPageSocialMetadata` helper (`src/i18n/serverLanguage.ts`): og:url = language-aware canonical, og:image on every page, og:locale per language. **Use it in every new page's `generateMetadata`.**
- `DEFAULT_OG_IMAGE` was a 404 → `/opengraph-image.png`.
- Titles ≤ 65 chars, no brand repetition; listing titles and descriptions are localized per language.
- Footer links `/predaj-a-prenajom` (it was orphaned), services link to `/chcem-predat` and `/chcem-prenajat`, and the cookies link goes straight to `/ochrana-osobnych-udajov#cookies`.
- Privacy page: localized metadata, its own canonical + hreflang.

## Open / next steps

1. **Location and category landing pages (biggest growth opportunity).** People search "byty na predaj Sereď", "dom Galanta", "pozemok Sereď". Right now filtering happens only through `?category=` / `?type=` on `/ponuka`, and those URLs canonical to `/ponuka`, so they can't rank. Proposed structure:
   ```
   /ponuka/byty   /ponuka/domy   /ponuka/pozemky   /ponuka/komercne
   /ponuka/sered  /ponuka/galanta  …   (or combined: /ponuka/byty-sered)
   ```
   Each page should be server-rendered, with a unique h1, a short intro text, the filtered listing cards as links, its own canonical and hreflang, and an entry in `sitemap.ts`. Only create combinations that actually have listings or real search demand (thin pages hurt the whole site).
2. **Long listing titles (the 16 warnings).** These come from the listing data itself (mostly the DE/EN translations, 66–89 chars). They're fine to leave. Shorter titles at the source would remove the warnings.
3. **Watch indexing.** In Search Console → Stránky, check that the 14 `/nehnutelnost/...` pages move to "Indexované" over the next 1–4 weeks. If some show "Objavené – momentálne neindexované", add more internal links to them (homepage featured listings, related listings on the detail page).
4. **`/ponuka?category=…` on the server** still renders the unfiltered grid (the client applies the filter). This is harmless while those URLs canonical to `/ponuka`; the landing pages from point 1 replace them.
5. Branch `fix/seo-crawlability` is merged into main and can be deleted.
