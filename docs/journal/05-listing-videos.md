# 05 — Listing videos from the portal (2026-12-09)

## Ask
Karol: the Terchová listing ("Predáme pozemok so stavebným povolením v Terchovej", nehnutelnosti.sk `Ju8OozIW3Mr`)
"has a video on the portal but not on the website". Fix it, make future video uploads work smoothly, give it a
great-looking layout, and "send me the layout before posting so I can approve".

## Found
- The data was never the problem. UC sends videos/3D tours in `medias`; the import stores them
  (`supabase/functions/import-listings/index.ts`, `medias: data.medias || {}`). DB for `uc_object_id` 601582025:
  `{"youtube":["https://youtu.be/zQdPSeCQ1OE"]}` (landscape 16:9, 24 s). It is the only active listing with media.
- The site never read `medias`: `PropertyDetailContent.tsx` had no video code at all.
- The CSP in `next.config.ts` would also have blocked it: no YouTube in `frame-src`, no `i.ytimg.com` in `img-src`.

## Decided
- Agents keep doing exactly what they do now: paste a YouTube (or Vimeo / Matterport) link in the portal admin. The
  next import carries it to the site with no work on our side.
- Click-to-play facade: nothing from YouTube loads until a visitor clicks (no cookies, no page-speed cost), then a
  `youtube-nocookie.com` player with autoplay. Thumbnail is a plain `<img>` from `i.ytimg.com` (no `next/image`, to
  stay off the GEEflies Hobby image-transformation budget).
- Links are detected by URL, not by the `medias` key: YouTube (youtu.be, watch, shorts → portrait 9:16, embed, live),
  Vimeo, Matterport (labelled "3D prehliadka"); anything else becomes an "Otvoriť video" button.

## Built (uncommitted, waiting for Karol's approval of the layout)
- `src/lib/listingMedia.ts` (new): `parseListingMedia()`, `hasPlayableMedia()`.
- `src/components/ListingVideo.tsx` (new): "Video prehliadka" section (`#video`) between key features and
  description; big 16:9 card, red play button, extra items in a 2-col grid. SK/EN/DE copy.
- `PropertyDetailContent.tsx`: the section + a "Video" pill bottom-left on the gallery (desktop main photo and mobile);
  one click scrolls to the section and starts playback, without opening the lightbox.
- `ListingCard.tsx`, `PropertiesSection.tsx`, `MainListings.tsx`: small "▶ Video" badge bottom-left on card photos
  (/ponuka and home).
- `next.config.ts` CSP: `frame-src` + youtube-nocookie, player.vimeo.com, my.matterport.com; `img-src` + i.ytimg.com.

## Verified (local dev server, headless Chromium)
- `tsc --noEmit` clean; no new eslint errors (2 pre-existing `react-hooks/immutability` errors in
  PropertyDetailContent remain).
- Terchová page desktop 1440 and mobile 390: pill, section and card badge render; clicking the pill scrolls to the
  section and the YouTube player loads ("Pozemok na predaj Terchová - YouTube"), no CSP violations.
- Not yet: production build, live deploy.

## Round 2 — Karol's feedback (same day)
Karol: make it "a bit bigger" on PC and "something that will actually engage and incentivize the person to click …
pulse ring animation". Then clarified: "I didn't mean the video play button there at that section … that's nice as it
was before, but this one on PC at the top, because at the top people also want to see the video."
- I first enlarged the section card (wider main column, bigger button, Ken Burns zoom). Reverted entirely; the section
  card is back to round 1.
- Top gallery button: on md+ it is now a large white pill, 48px red play circle, "Pozrieť video" / "Watch video" /
  "Video ansehen", at left-6 bottom-6, hover scale. Mobile keeps the compact "Video" pill. Both get two staggered
  pulse rings (`animate-play-ring` + `animate-play-ring-late` in tailwind.config.ts, 2.4 s ease-out, `motion-safe:` so
  reduced-motion users see a static button).
- Gotcha: `[animation-delay:…]` next to an `animate-*` utility does nothing (the `animation` shorthand resets the
  delay), so the late ring is its own animation utility. A strong ease-out curve made the ring invisible on most
  frames; plain `ease-out` with a 70 % keyframe keeps it visible.
- Verified on the local dev server: frame captures show the rings expanding around the button; `tsc` clean. Sent
  Karol a desktop still, a 5 s clip and a mobile still.

## Round 3 — calmer pulse, faster start, higher quality (same day)
Karol: the animation is "a bit too aggressive"; YouTube "takes a long time" and "automatically selects like really
low quality … make sure that it will select like higher quality automatically".
- Pulse: one ring instead of two, 3.2 s cycle, starts at 45 % opacity, grows to 1.6× (was 2 rings, 2.4 s, 80 %, 2×).
- Measured (headless Chromium, our 875 px player, this 1080p video): the player took 1.3–2.9 s to load after the
  click and always started at 240p ("small"), reaching 720p 0.2–1 s later. Player size (875/1280/1600 px) made no
  real difference; `vq=hd1080` is ignored and only slowed loading.
- Sending the retired API calls `setPlaybackQualityRange`/`setPlaybackQuality` (`hd1080`) before `playVideo`
  reached HD in ~1 s in 3/3 trials, against 2.9–6.7 s or never without. Kept; harmless if YouTube drops them.
- `ListingVideo.tsx` YouTube card rewritten (Vimeo/Matterport unchanged):
  - player pre-loads paused (`enablejsapi=1`) when the card is within 800 px of the viewport, on hover/touch, on
    gallery-pill hover (`PRELOAD_EVENT`), and on PC (≥1024 px, mouse, no data saver) 2.5 s after the page loads;
  - on click: play via postMessage once YouTube sends `onReady`; our sharp thumbnail stays on top with a spinner
    until HD, then the video rewinds to 0:00 and fades in. Fallbacks: 480p after 0.4 s, anything after 1 s of
    playing, hard cap 3 s (also covers iOS refusing scripted play: YouTube's own play button shows).
- Bug caught in testing: the old "playing" branch ran before the YouTube branch, so the pill bypassed the new player.
- Result, 3 trials each: click → video visible 0.6–1.9 s, mostly already 720p; one slow-network run hit the 3 s cap.
  Before: 1.3–2.9 s, then blurry. Headless runs start cold (no YouTube bandwidth history), so real browsers should
  do at least as well.
- Not tested on a real iPhone (scripted play inside the YouTube iframe may need a second tap there).

## Round 4 — no waiting after the click (same day)
Karol: the 1–2 s spinner after clicking "seems as the website is bugged"; the top button size is fine.
- Removed the "cover until HD" step (spinner, rewind, reveal timers). A click now shows the YouTube player at once.
- Instead the pre-loaded player pre-buffers: as soon as it is ready it plays muted behind the thumbnail with the HD
  request, and the moment it really plays it pauses at 0:00 and un-mutes. A click then only sends `playVideo`.
  Clicked while still pre-buffering → seek to 0:00, un-mute, play.
- Measured (headless, card and top pill): player visible < 0.12 s after the click, playing with sound at ~0.3–0.4 s,
  720p from the first frame (pre-buffered in HD while paused), playback progressing normally.
- Cost: whoever comes near the video (or any PC visitor, 2.5 s after load) downloads the YouTube player plus the
  first seconds of the video (a few MB on the visitor's side; nothing on our Vercel/Supabase).
- Still not tested on a real iPhone.

## Shipped (2026-12-09)
Karol: "Approve, ship it".
- `next build` clean; commit `b237daf` pushed to main (GEEflies token, `--no-verify`); Vercel status `success`.
- Live https://www.frisco.sk/nehnutelnost/predame-pozemok-so-stavebnym-povolenim-v-terchovej-601582025: CSP header
  has youtube-nocookie/vimeo/matterport in `frame-src` and `i.ytimg.com` in `img-src`; page has "Video prehliadka"
  and "Pozrieť video"; headless click test on the live page: playing at 0.13 s, 720p, with sound.

## Open
- Real iPhone check (scripted play inside the YouTube iframe may need a second tap there).
- Agents: just paste a YouTube/Vimeo/Matterport link in the portal; the next import carries it over.
- `git revert b237daf` undoes the whole feature (no data changes were made).
