export type ParsedSeriesUrl = { siteId: string; slug: string; type: 'manhwa' | 'novel' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^\d{1,12}$/;
const SLUG = /^[\w-]{1,200}$/;
/** Every slug the app accepts. Vortex Scans uses punctuation; the first character keeps out "." and "..". */
export const SERIES_SLUG = /^[\w-][\w.,:'!()~-]{0,199}$/;

/** Decodes a slug from a link, or returns null when the app does not accept it. */
export function decodeSlug(raw: string): string | null {
  try {
    const slug = decodeURIComponent(raw);
    return SERIES_SLUG.test(slug) ? slug : null;
  } catch {
    return null;
  }
}

function matchHost(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * Parses a pasted series URL from a supported site into its adapter siteId, slug, and default type.
 * Returns null if the input is not a recognized HTTPS series URL.
 */
export function parseSeriesUrl(raw: string): ParsedSeriesUrl | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) return null;
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);

  if (matchHost(host, 'asurascans.com')) {
    if ((parts[0] === 'series' || parts[0] === 'comics') && parts[1] && SLUG.test(parts[1])) {
      return { siteId: 'asura', slug: parts[1], type: 'manhwa' };
    }
    return null;
  }

  if (matchHost(host, 'chikari.moe')) {
    if (parts[0] === 'series' && parts[1] && SLUG.test(parts[1])) {
      return { siteId: 'chikari', slug: parts[1], type: 'manhwa' };
    }
    return null;
  }

  if (matchHost(host, 'mangadex.org')) {
    if (parts[0] === 'title' && parts[1] && UUID.test(parts[1])) {
      return { siteId: 'mangadex', slug: parts[1].toLowerCase(), type: 'manhwa' };
    }
    return null;
  }

  if (matchHost(host, 'vortexscans.org') || matchHost(host, 'vortexscans.com')) {
    const slug = parts[0] === 'series' && parts[1] ? decodeSlug(parts[1]) : null;
    return slug ? { siteId: 'vortex', slug, type: 'manhwa' } : null;
  }

  if (matchHost(host, 'webtoons.com')) {
    const id = u.searchParams.get('title_no') ?? '';
    if (parts[0] !== 'en' || !ID.test(id)) return null;
    const canvas = parts[1] === 'canvas' || parts[1] === 'challenge';
    return { siteId: 'webtoon', slug: canvas ? `canvas-${id}` : id, type: 'manhwa' };
  }

  if (matchHost(host, 'tapas.io')) {
    if (parts[0] === 'series' && parts[1] && SLUG.test(parts[1])) {
      return { siteId: 'tapas', slug: parts[1], type: 'manhwa' };
    }
    return null;
  }

  if (matchHost(host, 'manta.net')) {
    const at = parts.indexOf('series');
    const id = u.searchParams.get('seriesId') ?? parts[at + 1] ?? '';
    return at >= 0 && ID.test(id) ? { siteId: 'manta', slug: id, type: 'manhwa' } : null;
  }

  if (matchHost(host, 'royalroad.com')) {
    if (parts[0] === 'fiction' && ID.test(parts[1] ?? '')) {
      return { siteId: 'royalroad', slug: parts[1], type: 'novel' };
    }
    return null;
  }

  return null;
}
