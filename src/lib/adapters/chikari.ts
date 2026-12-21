import type { Adapter, FetchedChapter } from './index';

// chikari.moe's public JSON API (the site itself is a SvelteKit app that reads the same endpoints).
type ApiSeries = { slug: string; title: string; type: string; medium?: string; cover_url: string | null };
type ApiChapter = { number: number; lang?: string; created_at: string | null };
type ChapterPage = { items: ApiChapter[]; total: number };

const kind = (s: ApiSeries): 'manhwa' | 'novel' => (s.medium === 'novel' || s.type === 'novel' ? 'novel' : 'manhwa');
const PAGE = 100;
const MAX_PAGES = 30; // 3000 chapters; stops a bad `total` from looping forever

export const chikari: Adapter = {
  siteId: 'chikari',

  async search(baseUrl, query, http) {
    const url = new URL(`/api/series?sort=popular&q=${encodeURIComponent(query)}&limit=20&offset=0`, baseUrl).toString();
    const body = JSON.parse(await http(url)) as { items: ApiSeries[] };
    return body.items.map((s) => ({ slug: s.slug, title: s.title, coverUrl: s.cover_url ?? null, type: kind(s) }));
  },

  async fetchSeries(baseUrl, slug, http) {
    const api = (p: string) => new URL(`/api/series/${encodeURIComponent(slug)}${p}`, baseUrl).toString();
    const series: ApiSeries = JSON.parse(await http(api('')));
    const list: ApiChapter[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const body: ChapterPage = JSON.parse(await http(api(`/chapters?limit=${PAGE}&offset=${page * PAGE}`)));
      list.push(...body.items);
      if (body.items.length < PAGE || list.length >= body.total) break;
    }
    const seen = new Set<number>();
    const chapters: FetchedChapter[] = list
      .filter((c) => (!c.lang || c.lang === 'en') && !seen.has(c.number) && seen.add(c.number))
      .sort((a, b) => a.number - b.number)
      .map((c) => ({
        sourceChapterId: String(c.number),
        label: `Chapter ${c.number}`,
        path: `/series/${slug}/${c.number}`,
        publishedAt: c.created_at,
      }));
    return { title: series.title, coverUrl: series.cover_url ?? null, chapters };
  },
};
