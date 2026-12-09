'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Box, ExternalLink, Loader2 } from 'lucide-react';
import { useLanguage } from '@/i18n/LanguageProvider';
import type { ListingMediaItem } from '@/lib/listingMedia';

const COPY = {
  sk: {
    heading: 'Video prehliadka',
    tour3d: '3D prehliadka',
    video: 'Video',
    ytTitle: 'Pozrite si nehnuteľnosť na videu',
    play: 'Prehrať video',
    open: 'Otvoriť video',
  },
  en: {
    heading: 'Video tour',
    tour3d: '3D tour',
    video: 'Video',
    ytTitle: 'Watch the property on video',
    play: 'Play video',
    open: 'Open video',
  },
  de: {
    heading: 'Video-Rundgang',
    tour3d: '3D-Rundgang',
    video: 'Video',
    ytTitle: 'Die Immobilie im Video ansehen',
    play: 'Video abspielen',
    open: 'Video öffnen',
  },
};

type Copy = (typeof COPY)['sk'];

function MediaCard({
  item,
  copy,
  autoplay,
  small,
}: {
  item: ListingMediaItem;
  copy: Copy;
  autoplay: boolean;
  small?: boolean;
}) {
  const [clicked, setClicked] = useState(false);
  const playing = clicked || autoplay;
  const is3d = item.kind === 'matterport';
  const label = is3d ? copy.tour3d : copy.video;
  const title = is3d ? copy.tour3d : copy.ytTitle;

  const frame = item.portrait ? 'aspect-[9/16] max-w-sm mx-auto' : 'aspect-video';

  if (item.kind === 'link') {
    return (
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-full border border-navy/20 px-5 py-2.5 text-sm font-medium text-navy hover:bg-navy hover:text-white transition-colors"
      >
        <ExternalLink className="w-4 h-4" />
        {copy.open}
      </a>
    );
  }

  if (item.kind === 'youtube' && item.id) {
    return <YouTubeCard item={item} copy={copy} autoplay={autoplay} small={small} frame={frame} title={title} label={label} />;
  }

  if (playing && item.embedUrl) {
    return (
      <div className={`relative ${frame} rounded-2xl overflow-hidden bg-navy w-full`}>
        <iframe
          src={item.embedUrl}
          title={title}
          loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 w-full h-full border-0"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setClicked(true)}
      aria-label={`${copy.play}: ${title}`}
      className={`group relative block w-full ${frame} rounded-2xl overflow-hidden bg-navy text-left border border-black/5`}
    >
      <FacadeContent item={item} small={small} label={label} title={title} />
    </button>
  );
}

/** Thumbnail, gradient, play button and caption shared by every media card. */
function FacadeContent({
  item,
  small,
  label,
  title,
  loading = false,
}: {
  item: ListingMediaItem;
  small?: boolean;
  label: string;
  title: string;
  loading?: boolean;
}) {
  const [thumb, setThumb] = useState(item.thumb ? (item.kind === 'youtube' ? `https://i.ytimg.com/vi/${item.id}/maxresdefault.jpg` : item.thumb) : undefined);
  const is3d = item.kind === 'matterport';
  const Icon = loading ? Loader2 : is3d ? Box : Play;
  const btnSize = small ? 'w-16 h-16' : 'w-20 h-20';

  return (
    <>
      {thumb && (
        // Plain <img>: avoids next/image transformations (free Vercel plan budget)
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumb}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            // YouTube serves a 120px grey placeholder when maxresdefault doesn't exist
            if (item.kind === 'youtube' && e.currentTarget.naturalWidth <= 120) {
              setThumb(item.thumb);
            }
          }}
          onError={() => {
            if (thumb !== item.thumb) setThumb(item.thumb);
          }}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      )}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-navy/80 to-transparent" />
      <span
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${btnSize} rounded-full bg-accent-red text-white flex items-center justify-center shadow-xl ring-8 ring-white/20 transition-transform duration-300 group-hover:scale-110`}
      >
        <Icon
          className={`${small ? 'w-6 h-6' : 'w-8 h-8'} ${loading ? 'animate-spin' : ''}`}
          fill={is3d || loading ? 'none' : 'currentColor'}
        />
      </span>
      <span className="absolute left-4 bottom-4 right-4 text-white">
        <span className="block text-xs uppercase tracking-widest text-white/80">{label}</span>
        <span className={`block font-medium ${small ? 'text-sm' : 'text-base md:text-lg'}`}>{title}</span>
      </span>
    </>
  );
}

/** Dispatch on window to warm up the YouTube player (e.g. when the gallery pill is hovered). */
export const PRELOAD_EVENT = 'listing-video-preload';

/**
 * YouTube that starts at once:
 * - the player loads quietly (paused) once the card is near the viewport, hovered, or on PC after the page settles,
 *   so a click shows the player and starts playback almost immediately;
 * - HD is requested before play (YouTube otherwise starts at 240p and climbs slowly).
 */
function YouTubeCard({
  item,
  copy,
  autoplay,
  small,
  frame,
  title,
  label,
}: {
  item: ListingMediaItem;
  copy: Copy;
  autoplay: boolean;
  small?: boolean;
  frame: string;
  title: string;
  label: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountedState, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [wantPlayState, setWantPlay] = useState(false);
  // Gallery pill (autoplay) = load and play.
  const mounted = mountedState || autoplay;
  const wantPlay = wantPlayState || autoplay;
  // The player shows the moment the visitor clicks (no waiting behind a spinner).
  const revealed = wantPlay;
  const stateRef = useRef({ playerState: -1, quality: '', currentTime: 0 });
  // Pre-buffering: once ready, play muted behind the thumbnail until it really plays, then pause at 0:00.
  const primeRef = useRef<'no' | 'priming' | 'primed'>('no');
  const wantPlayRef = useRef(false);
  useEffect(() => { wantPlayRef.current = wantPlay; }, [wantPlay]);

  const command = useCallback((func: string, args: unknown[] = []) => {
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  // Pre-load the player once the card comes within ~800px of the viewport.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || mounted) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setMounted(true);
    }, { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [mounted]);

  // PC (wide screen, mouse, no data saver): pre-load quietly 2.5 s after the page settles, so the
  // gallery pill at the top starts as fast as the card. Also pre-load when the pill is hovered.
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const desktop = window.matchMedia('(min-width: 1024px) and (hover: hover)').matches && !conn?.saveData;
    const t = desktop ? setTimeout(() => setMounted(true), 2500) : undefined;
    const onHint = () => setMounted(true);
    window.addEventListener(PRELOAD_EVENT, onHint);
    return () => { if (t) clearTimeout(t); window.removeEventListener(PRELOAD_EVENT, onHint); };
  }, []);

  // Player events (YouTube iframe API over postMessage).
  useEffect(() => {
    if (!mounted) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow || typeof e.data !== 'string') return;
      let data: { event?: string; info?: { playerState?: number; playbackQuality?: string; currentTime?: number } };
      try { data = JSON.parse(e.data); } catch { return; }
      if (data.event === 'onReady') setReady(true);
      const info = data.info;
      if (info) {
        const s = stateRef.current;
        if (typeof info.playerState === 'number') s.playerState = info.playerState;
        if (typeof info.playbackQuality === 'string') s.quality = info.playbackQuality;
        if (typeof info.currentTime === 'number') s.currentTime = info.currentTime;
        if (primeRef.current === 'priming' && s.playerState === 1 && !wantPlayRef.current) {
          command('pauseVideo');
          command('seekTo', [0, true]);
          command('unMute');
          primeRef.current = 'primed';
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [mounted, command]);

  // Pre-buffer the opening seconds in HD (muted, hidden), so a click plays instantly.
  useEffect(() => {
    if (!ready || wantPlayRef.current || primeRef.current !== 'no') return;
    primeRef.current = 'priming';
    command('mute');
    command('setPlaybackQualityRange', ['hd1080', 'hd1080']);
    command('setPlaybackQuality', ['hd1080']);
    command('playVideo');
  }, [ready, command]);

  // Start playback once the visitor asked and the player is ready; nudge once more if it hasn't started.
  useEffect(() => {
    if (!wantPlay || !ready) return;
    // Officially retired, but measured 2026-12-09: asking for HD before play gets YouTube to HD in ~1 s
    // (3/3 trials) instead of 3–7 s or never. Harmless if YouTube ignores it.
    command('setPlaybackQualityRange', ['hd1080', 'hd1080']);
    command('setPlaybackQuality', ['hd1080']);
    if (primeRef.current === 'priming') {
      // Clicked while still pre-buffering: restart from 0:00 with sound.
      command('seekTo', [0, true]);
    }
    primeRef.current = 'primed';
    command('unMute');
    command('playVideo');
    const retry = setTimeout(() => {
      if (stateRef.current.playerState !== 1 && stateRef.current.playerState !== 3) command('playVideo');
    }, 1200);
    return () => clearTimeout(retry);
  }, [wantPlay, ready, command]);

  const src = mounted
    ? `https://www.youtube-nocookie.com/embed/${item.id}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`
    : undefined;

  return (
    <div
      ref={rootRef}
      className={`relative ${frame} w-full rounded-2xl overflow-hidden bg-navy border border-black/5`}
      onPointerEnter={() => setMounted(true)}
      onTouchStart={() => setMounted(true)}
    >
      {src && (
        <iframe
          ref={iframeRef}
          src={src}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          onLoad={() => iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: item.id }), '*')}
          className="absolute inset-0 w-full h-full border-0"
          tabIndex={revealed ? 0 : -1}
        />
      )}
      <button
        type="button"
        onClick={() => { setMounted(true); setWantPlay(true); }}
        aria-label={`${copy.play}: ${title}`}
        aria-hidden={revealed}
        tabIndex={revealed ? -1 : 0}
        className={`group absolute inset-0 z-10 block w-full text-left transition-opacity duration-200 ${revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
      >
        <FacadeContent item={item} small={small} label={label} title={title} />
      </button>
    </div>
  );
}

interface ListingVideoProps {
  items: ListingMediaItem[];
  /** Increment to start the first playable item (used by the gallery pill). */
  autoplaySignal?: number;
}

export function ListingVideo({ items, autoplaySignal = 0 }: ListingVideoProps) {
  const { language } = useLanguage();
  const copy = COPY[language] ?? COPY.sk;
  if (items.length === 0) return null;

  const playable = items.filter((i) => i.kind !== 'link');
  const links = items.filter((i) => i.kind === 'link');
  const [first, ...rest] = playable;
  const only3d = playable.length > 0 && playable.every((i) => i.kind === 'matterport');
  const heading = only3d ? copy.tour3d : copy.heading;

  return (
    <div id="video" className="scroll-mt-28">
      <h2 className="text-2xl font-serif font-bold text-navy mb-4">{heading}</h2>
      {first && <MediaCard item={first} copy={copy} autoplay={autoplaySignal > 0} />}
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-4 mt-4">
          {rest.map((item) => (
            <MediaCard key={item.url} item={item} copy={copy} autoplay={false} small />
          ))}
        </div>
      )}
      {links.length > 0 && (
        <div className="flex flex-wrap gap-3 mt-4">
          {links.map((item) => (
            <MediaCard key={item.url} item={item} copy={copy} autoplay={false} />
          ))}
        </div>
      )}
    </div>
  );
}
