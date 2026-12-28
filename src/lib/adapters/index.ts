import type { PoliteFetch } from './http';
import { asura } from './asura';
import { chikari } from './chikari';
import { mangadex } from './mangadex';
import { manta } from './manta';
import { royalroad } from './royalroad';
import { tapas } from './tapas';
import { vortex } from './vortex';
import { webtoon } from './webtoon';

export type SearchResult = { slug: string; title: string; coverUrl: string | null; type: 'manhwa' | 'novel' };
export type FetchedChapter = { sourceChapterId: string; label: string; path: string; publishedAt: string | null };
/** `type` is set only by sites that state it; otherwise the caller's guess stands.
 * `partial` means the source lists only its newest chapters, so a missing one is not a removed one. */
export type FetchedSeries = { title: string; coverUrl: string | null; chapters: FetchedChapter[]; type?: 'manhwa' | 'novel'; partial?: boolean };

export interface Adapter {
  siteId: string;
  /** Left out when the site does not allow it; its series are then added by link only. */
  search?(baseUrl: string, query: string, http: PoliteFetch): Promise<SearchResult[]>;
  /** Chapters ordered oldest to newest. Paths are site-relative so a domain move only changes sites.base_url. */
  fetchSeries(baseUrl: string, slug: string, http: PoliteFetch): Promise<FetchedSeries>;
}

// Reaper is not written yet (site down); its sites row stays disabled.
export const adapters: Record<string, Adapter> = { asura, chikari, mangadex, manta, royalroad, tapas, vortex, webtoon };

export function chapterUrl(baseUrl: string, path: string): string {
  return new URL(path, baseUrl).toString();
}
