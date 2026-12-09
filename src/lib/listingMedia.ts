export type ListingMediaKind = 'youtube' | 'vimeo' | 'matterport' | 'link';

export interface ListingMediaItem {
  kind: ListingMediaKind;
  id?: string;
  url: string;
  portrait: boolean;
  embedUrl?: string;
  thumb?: string;
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

function parseOne(raw: string): ListingMediaItem | null {
  const url = raw.trim();
  if (!/^https?:\/\//i.test(url)) return null;

  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const parts = u.pathname.split('/').filter(Boolean);

  // YouTube
  let ytId: string | undefined;
  let portrait = false;
  if (host === 'youtu.be') {
    ytId = parts[0];
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    if (parts[0] === 'watch') {
      ytId = u.searchParams.get('v') ?? undefined;
    } else if (parts[0] === 'shorts') {
      ytId = parts[1];
      portrait = true;
    } else if (parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') {
      ytId = parts[1];
    }
  }
  if (ytId && YT_ID.test(ytId)) {
    return {
      kind: 'youtube',
      id: ytId,
      url,
      portrait,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      thumb: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const idPart = host === 'player.vimeo.com' ? parts[parts.indexOf('video') + 1] : [...parts].reverse().find((p) => /^\d+$/.test(p));
    if (idPart && /^\d+$/.test(idPart)) {
      return {
        kind: 'vimeo',
        id: idPart,
        url,
        portrait: false,
        embedUrl: `https://player.vimeo.com/video/${idPart}?autoplay=1&dnt=1`,
      };
    }
  }

  // Matterport
  if (host === 'my.matterport.com' && parts[0] === 'show') {
    const m = u.searchParams.get('m');
    if (m && /^[A-Za-z0-9]+$/.test(m)) {
      return {
        kind: 'matterport',
        id: m,
        url,
        portrait: false,
        embedUrl: `https://my.matterport.com/show/?m=${m}&play=1`,
      };
    }
  }

  return { kind: 'link', url, portrait: false };
}

/** Parse listings.medias ({"youtube":["url"], ...}) into an ordered, deduped list. Detects by URL, not key. */
export function parseListingMedia(medias: Record<string, string[]> | null | undefined): ListingMediaItem[] {
  if (!medias || typeof medias !== 'object') return [];
  const out: ListingMediaItem[] = [];
  const seen = new Set<string>();
  for (const values of Object.values(medias)) {
    const list = Array.isArray(values) ? values : typeof values === 'string' ? [values] : [];
    for (const v of list) {
      if (typeof v !== 'string') continue;
      const item = parseOne(v);
      if (!item) continue;
      const key = item.id ? `${item.kind}:${item.id}` : item.url;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  // Playable embeds first, plain links last
  return out.sort((a, b) => Number(a.kind === 'link') - Number(b.kind === 'link'));
}

/** True when the listing has at least one playable video / 3D tour (not just a plain link). */
export function hasPlayableMedia(medias: Record<string, string[]> | null | undefined): boolean {
  return parseListingMedia(medias).some((m) => m.kind !== 'link');
}
