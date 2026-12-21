// MangaDex forbids hotlinking its images, so its covers go through /api/cover; other sites load directly.
const MANGADEX = 'https://uploads.mangadex.org/covers/';
const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpe?g|png|gif|webp)\.256\.jpg$/i;

export function coverSrc(url: string): string {
  return url.startsWith(MANGADEX) ? `/api/cover?p=${encodeURIComponent(url.slice(MANGADEX.length))}` : url;
}

/** The MangaDex URL for a proxied cover path, or null if it is not exactly a cover thumbnail. */
export function mangadexCoverUrl(path: string | null): string | null {
  return path && PATH.test(path) ? MANGADEX + path : null;
}
