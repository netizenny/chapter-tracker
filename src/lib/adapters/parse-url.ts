export type ParsedSeriesUrl = { siteId: string; slug: string; type: 'manhwa' | 'novel' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[\w-]{1,200}$/;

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

  return null;
}
