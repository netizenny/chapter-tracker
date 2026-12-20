import type { PoliteFetch } from './http';
import { asura } from './asura';

export type SearchResult = { slug: string; title: string; coverUrl: string | null; type: 'manhwa' | 'novel' };
export type FetchedChapter = { sourceChapterId: string; label: string; path: string; publishedAt: string | null };
export type FetchedSeries = { title: string; coverUrl: string | null; chapters: FetchedChapter[] };

export interface Adapter {
  siteId: string;
  search(baseUrl: string, query: string, http: PoliteFetch): Promise<SearchResult[]>;
  /** Chapters ordered oldest to newest. Paths are site-relative so a domain move only changes sites.base_url. */
  fetchSeries(baseUrl: string, slug: string, http: PoliteFetch): Promise<FetchedSeries>;
}

// Reaper and chikari adapters are not written yet (site down / domain unconfirmed); their sites rows stay disabled.
export const adapters: Record<string, Adapter> = { asura };

export function chapterUrl(baseUrl: string, path: string): string {
  return new URL(path, baseUrl).toString();
}
