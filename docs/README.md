# frisco.sk docs

## Status (2026-12-09)
2026-12-09: listing videos (journal 05). Portal YouTube/Vimeo/Matterport links were imported into `medias` but never shown, and the CSP blocked YouTube. Video section, pulsing gallery button, card badge and an instant-start HD YouTube player are live since `b237daf` (journal 05). Agents just paste a video link in the portal.
2026-12-07: listing photos now mirror the UC export exactly (journal 04). Listing 542 showed old, deleted photos: old AI-enhanced copies won over new photos, and removed photos were never deleted. Import fixed and deployed, all enhanced copies cleared, 542 cleaned.
2026-11-27: pages are cacheable (journal 03). Language comes from the URL (`app/[lang]/`, bare SK URLs via next.config rewrites), proxy/cookie removed, pages ISR (listings 5 min, others 1 day), the uc-import webhook refreshes listing pages at once. Live since 27 Nov (`ff5f515` + fix `63109c2`): every page `x-vercel-cache: HIT`, no Set-Cookie. Goal: keep the GEEflies Hobby account under its Active CPU limit; re-measure usage in a few days.
2026-10-26: AI image enhancement removed (its cron log drained Supabase disk IO), listings cached, /ponuka blank-screen fixed, speed pass live (mobile homepage 9.0 → 2.2 MB). Open items + owner message draft: end of journal 01.

## Index
- [seo.md](seo.md): SEO overhaul and next steps
- [duplicate-listing-images-fix.md](duplicate-listing-images-fix.md)
- Journal
  - [01 — Site down: Supabase disk IO starved](journal/01-site-down-supabase-disk-io.md)
  - [02 — 18 → 19 years across the site](journal/02-19-years.md)
  - [03 — Cacheable pages: cut Vercel usage](journal/03-cacheable-pages.md)
  - [04 — Listing 542: stale photos, import now mirrors UC](journal/04-stale-listing-photos.md)
  - [05 — Listing videos from the portal](journal/05-listing-videos.md)
