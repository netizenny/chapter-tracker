import type { Adapter } from './index';
import { searchSitemap } from './sitemap';

// Manta's public JSON API. It has no search endpoint, so search uses the sitemap. Slugs are the series id.
// Locked episodes are listed too.
type ApiEpisode = { id: number; ord: number; openAt: string | null; data: { title?: string } | null };
type ApiSeries = { type: number; data: { title: { en?: string } }; image: Record<string, { downloadUrl?: string }> | null; episodes: ApiEpisode[] };
const NOVEL = 40;

export const manta: Adapter = {
  siteId: 'manta',

  search(baseUrl, query, http) {
    return searchSitemap('manta', query, http, async () => {
      const xml = await http(new URL('/sitemap.xml', baseUrl).toString(), 'application/xml');
      return [...xml.matchAll(/\/en\/series\/([^/?<]+)\?seriesId=(\d+)</g)].map(([, name, slug]) => ({ slug, name }));
    });
  },

  async fetchSeries(baseUrl, slug, http) {
    const s = (JSON.parse(await http(new URL(`/front/v1/series/${encodeURIComponent(slug)}`, baseUrl).toString())) as { data: ApiSeries }).data;
    if (!s.data.title.en) throw new Error('Manta series has no English title');
    const now = Date.now();
    return {
      title: s.data.title.en,
      coverUrl: s.image?.['1280x1840_480']?.downloadUrl ?? null,
      type: s.type === NOVEL ? 'novel' : 'manhwa',
      chapters: s.episodes
        .filter((e) => !e.openAt || Date.parse(e.openAt) <= now)
        .sort((a, b) => a.ord - b.ord)
        .map((e) => ({ sourceChapterId: String(e.id), label: e.data?.title?.trim() || `Episode ${e.ord}`, path: `/en/episodes/${e.id}`, publishedAt: e.openAt })),
    };
  },
};
