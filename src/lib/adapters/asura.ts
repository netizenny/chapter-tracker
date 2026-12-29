import type { Adapter, FetchedChapter } from './index';

// Asura's public JSON API (the HTML series pages sit behind a Cloudflare challenge; the API does not).
type ApiSeries = { slug: string; title: string; cover: string | null; type: string; public_url: string };
type ApiChapter = { id: number; number: number; is_premium: boolean; early_access_until?: string | null; published_at: string | null };

const kind = (t: string): 'manhwa' | 'novel' => (t === 'novel' ? 'novel' : 'manhwa');

export const asura: Adapter = {
  siteId: 'asura',

  async search(baseUrl, query, http) {
    const body = JSON.parse(await http(new URL(`/api/search?q=${encodeURIComponent(query)}`, baseUrl).toString()));
    // No matches comes back as `data: null`; a missing `data` still fails, because that means the format changed.
    if (body.data === null) return [];
    return (body.data as ApiSeries[]).map((s) => ({ slug: s.slug, title: s.title, coverUrl: s.cover ?? null, type: kind(s.type) }));
  },

  async fetchSeries(baseUrl, slug, http) {
    const api = (p: string) => new URL(`/api/series/${encodeURIComponent(slug)}${p}`, baseUrl).toString();
    // The API answers some series as {series} and others as {data: {series}}.
    const body = JSON.parse(await http(api(''))) as { series?: ApiSeries; data?: { series?: ApiSeries } };
    const series = body.series ?? body.data?.series;
    if (!series) throw new Error('Asura series answer not understood');
    const list: ApiChapter[] = JSON.parse(await http(api('/chapters'))).data;
    const now = Date.now();
    const chapters: FetchedChapter[] = list
      // Paywalled or early-access chapters are not readable yet; they show up once they turn free.
      .filter((c) => !c.is_premium && !(c.early_access_until && Date.parse(c.early_access_until) > now))
      .sort((a, b) => a.number - b.number)
      .map((c) => ({
        sourceChapterId: String(c.id),
        label: `Chapter ${c.number}`,
        path: `${series.public_url}/chapter/${c.number}`,
        publishedAt: c.published_at,
      }));
    return { title: series.title, coverUrl: series.cover ?? null, chapters, type: kind(series.type) };
  },
};
