import type { PoliteFetch } from './http';
import { asura } from './asura';
import { chikari } from './chikari';
import { mangadex } from './mangadex';

export type SearchResult = { slug: string; title: string; coverUrl: string | null; type: 'manhwa' | 'novel' };
export type FetchedChapter = { sourceChapterId: string; label: string; path: string; publishedAt: string | null };
/** `type` is set only by sites that state it; otherwise the caller's guess stands. */
export type FetchedSeries = { title: string; coverUrl: string | null; chapters: FetchedChapter[]; type?: 'manhwa' | 'novel' };

export interface Adapter {
  siteId: string;
  search(baseUrl: string, query: string, http: PoliteFetch): Promise<SearchResult[]>;
  /** Chapters ordered oldest to newest. Paths are site-relative so a domain move only changes sites.base_url. */
  fetchSeries(baseUrl: string, slug: string, http: PoliteFetch): Promise<FetchedSeries>;
}

// Reaper is not written yet (site down); its sites row stays disabled.
export const adapters: Record<string, Adapter> = { asura, chikari, mangadex };

export function chapterUrl(baseUrl: string, path: string): string {
  return new URL(path, baseUrl).toString();
}
