import type { PoliteFetch } from './http';
import type { SearchResult } from './index';

// Title search for sites that disallow their own search but publish a sitemap of every series.
// Titles come from the link text ("solo-leveling"), so accents and punctuation are missing until the series is followed.
export type SitemapEntry = { slug: string; name: string; coverUrl?: string | null; type?: 'manhwa' | 'novel' };
type Indexed = SitemapEntry & { words: string };

const DAY = 24 * 3600_000;
const LIMIT = 20;
// Kept per fetcher, so tests do not share it. shortcut: held in memory, so each server start downloads it again.
const cache = new WeakMap<PoliteFetch, Map<string, { at: number; entries: Promise<Indexed[]> }>>();

/** "Hero's Return!" and "heros-return" both become "heros return". */
const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

async function index(load: () => Promise<SitemapEntry[]>): Promise<Indexed[]> {
  const bySlug = new Map<string, Indexed>();
  for (const e of await load()) if (!bySlug.has(e.slug)) bySlug.set(e.slug, { ...e, words: plain(e.name) });
  // An empty list means the format changed; without this, search would claim there are no matches.
  if (bySlug.size === 0) throw new Error('sitemap not understood');
  return [...bySlug.values()];
}

export async function searchSitemap(siteId: string, query: string, http: PoliteFetch, load: () => Promise<SitemapEntry[]>): Promise<SearchResult[]> {
  const sites = cache.get(http) ?? new Map<string, { at: number; entries: Promise<Indexed[]> }>();
  cache.set(http, sites);
  let hit = sites.get(siteId);
  if (!hit || Date.now() - hit.at > DAY) {
    const fresh = { at: Date.now(), entries: index(load) };
    // Stored before it finishes: a search that times out still leaves the list ready for the next one.
    sites.set(siteId, (hit = fresh));
    fresh.entries.catch(() => { if (sites.get(siteId) === fresh) sites.delete(siteId); });
  }

  const q = plain(query);
  if (!q) return [];
  const wanted = q.split(' ');
  const rank = (words: string) => (words === q ? 0 : words.startsWith(`${q} `) ? 1 : ` ${words}`.includes(` ${q}`) ? 2 : 3);
  return (await hit.entries)
    .filter((e) => wanted.every((w) => ` ${e.words}`.includes(` ${w}`)))
    .sort((a, b) => rank(a.words) - rank(b.words) || a.words.length - b.words.length)
    .slice(0, LIMIT)
    .map((e) => ({ slug: e.slug, title: e.words.replace(/(^| )\p{L}/gu, (c) => c.toUpperCase()), coverUrl: e.coverUrl ?? null, type: e.type ?? 'manhwa' }));
}
