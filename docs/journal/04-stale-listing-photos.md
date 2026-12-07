# 04 — Listing 542 showed old, deleted photos (2026-12-07)

## Ask
FRISCO forwarded a reply from Nehnuteľnosti.sk support (ticket NHadmin#489845). Denisa had written that listing 542
looks right in the admin, "ale na našej stránke sú staré vymazané fotky" (but our site shows the old, deleted
photos). Support checked the export (UC id `JuGY3XIByI-`) and said changes go through correctly on their side. Karol:
"fix everything and make sure it will not happen in the future."

## Found
Listing 542 = `predame-stavebny-pozemok-v-obci-soporna-2641779781` (`agency_id` 542, `uc_object_id` 2641779781).
The export was fine. The bug was in our import (`supabase/functions/import-listings/index.ts`, `handleImages`):

1. **Old enhanced copies won.** Positions 0–3 still had AI-enhanced R2 copies of the March photos in
   `enhanced_url`. The import refreshed `original_url` with the new photos, but `getBestImageUrl`
   (`src/api/listingsService.ts`) prefers a real enhanced copy, so the site kept showing the old photos.
2. **Removed photos were never deleted.** Today's export sent 9 photos, but the DB had 12. The import kept rows UC
   no longer sends on purpose, "to keep Gemini credit work" (comment from July, `docs/duplicate-listing-images-fix.md`).

AI enhancement was removed on 2026-10-26 (journal 01), so both protections were only keeping stale photos around.
Any agent who replaced or removed photos on a listing that had enhanced copies or more photos before would have hit
this. 5 of the 15 active listings had enhanced copies (73 photos).

UC rotates image URLs on every export, so the import can't tell a re-sent photo from a new one. Checked: UC signed
URLs from March 2026 still load (HTTP 200), so dropping enhanced copies doesn't break any image.

## Decided
UC is the only source of truth: the site shows exactly the photos the export last sent, in that order. Karol accepted
that the other listings with AI-enhanced photos switch to the agency's own (watermarked) photos.

## Built
- `handleImages` on update: every position UC sends gets UC's current URL, and any `enhanced_url`/`upscaled_url` on
  that row is cleared. Rows at positions ≥ the number of photos sent are deleted. Guard: an empty `images: []` deletes
  nothing (logged as a warning), in case UC ever sends a partial update without photos.
- Manual photos are never touched: only rows whose `original_url` is a `unitedclassifieds.sk/` URL are synced or
  deleted. The one manual photo today: route map `manual/2846484767/mapa-cesty.webp` (R2, sort_order 100, added
  2026-09-24) on listing 2846484767 (Sereď building plots). The first deploy lacked this guard and would have
  deleted it at that listing's next import; caught on /ponuka during verification and redeployed before any import.
- Deployed: `supabase functions deploy import-listings --project-ref fcvswlurtchqorgnwclw --no-verify-jwt`.
  Boot check: POST `{}` → `{"code":10,"message":"Wrong login data"}` (expected auth rejection).
- Live data (service role, PostgREST):
  - deleted listing 542's rows at sort_order 9–11 (3 rows);
  - cleared `enhanced_url`/`upscaled_url` on every row that had one (275 rows, incl. deleted listings and rows that
    held a stale UC URL there). Remaining with an enhanced copy: 0. Listing 542 now has positions 0–8.
  - Backup of all 278 touched rows before the change: `~/GITHUB REPOS/frisco/backup-listing_images-2026-12-07.json`
    (outside git).

## Verified
- Live listing 542 page (after the 5-min ISR cache expired, ~13:50): 0 `r2.dev` images, 9 UC photos, the same 9
  the export sent today.
- `/ponuka`: the only `r2.dev` URL left is the manual route map above (an `original_url`, not an enhanced copy).
- DB: 0 rows with `enhanced_url`/`upscaled_url`; listing 542 has positions 0–8.
- Not exercised: a real UC import against the new code (no way to trigger one from here). The next time an agent
  saves a listing, check the function logs for `Deleted N images UC no longer sends` / no errors.

## Open
- Other listings could still have leftover photos past their current count (a photo removed before today). The fixed
  import deletes them the next time UC sends that listing; UC re-sends a listing whenever an agent saves it.
- `getBestImageUrl` still prefers enhanced copies if any ever appear; none can now (nothing writes those columns).
- Reply to FRISCO / Nehnuteľnosti: not sent from here (Karol's call).

## How to undo
`git revert <this commit>` + redeploy the function with the command above. Restore data from the backup JSON
(PATCH each row's `enhanced_url`/`upscaled_url` by `id`; re-insert the 3 deleted 542 rows).
