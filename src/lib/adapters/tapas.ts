import { decodeEntities, metaContent } from './html';
import type { Adapter, FetchedChapter } from './index';
import { searchSitemap } from './sitemap';

// Tapas serves its episode list as HTML inside JSON, 20 at a time (it rejects larger pages).
// Search uses the sitemap: robots.txt disallows the site's own. Locked episodes are listed too.
// shortcut: every check rereads the whole list (about 30 s for 570 episodes), read only the newest pages if runs get too long.
type EpisodePage = { data: { pagination: { has_next: boolean }; body: string } };
const MAX_PAGES = 150; // 3000 episodes; stops a bad `has_next` from looping forever

const text = (html: string, cls: string) => decodeEntities(html.match(new RegExp(`class="${cls}"[^>]*>([^<]*)<`))?.[1] ?? '').replace(/\s+/g, ' ').trim();

export const tapas: Adapter = {
  siteId: 'tapas',

  search(baseUrl, query, http) {
    return searchSitemap('tapas', query, http, async () => {
      const read = async (type: 'manhwa' | 'novel', file: string) => {
        const xml = await http(new URL(file, baseUrl).toString(), 'application/xml');
        return [...xml.matchAll(/<loc>[^<]*\/series\/([\w-]+)<\/loc>/g)].map(([, slug]) => ({ slug, name: slug, type }));
      };
      return (await Promise.all([read('novel', '/sitemap-novel.xml'), read('manhwa', '/sitemap-comic.xml')])).flat();
    });
  },

  async fetchSeries(baseUrl, slug, http) {
    // Asked for JSON, this address returns a fragment without the id and title.
    const info = await http(new URL(`/series/${encodeURIComponent(slug)}/info`, baseUrl).toString(), 'text/html');
    const id = metaContent(info, 'al:ios:url')?.match(/series\/(\d+)/)?.[1];
    const heading = metaContent(info, 'og:title') ?? ''; // "Read <title> | Tapas Web Novels"
    const title = heading.replace(/^Read /, '').replace(/ \| Tapas[^|]*$/, '');
    if (!id || !title) throw new Error('Tapas series page not understood');

    const chapters: FetchedChapter[] = [];
    const seen = new Set<string>();
    for (let page = 1, more = true; more; page++) {
      // A cut-off list would mark the missing episodes as removed.
      if (page > MAX_PAGES) throw new Error('Tapas episode list is too long');
      const { data }: EpisodePage = JSON.parse(await http(new URL(`/series/${id}/episodes?page=${page}&sort=OLDEST&max_limit=20`, baseUrl).toString()));
      const items = data.body.split('<li ').slice(1);
      for (const item of items) {
        const ep = item.match(/data-permalink="\/episode\/(\d+)"/)?.[1];
        if (!ep) throw new Error('Tapas episode not understood');
        if (seen.has(ep)) continue;
        seen.add(ep);
        const label = text(item, 'info__label') || 'Episode';
        const name = text(item, 'info__title');
        chapters.push({ sourceChapterId: ep, label: name && name !== label ? `${label}: ${name}` : label, path: `/episode/${ep}`, publishedAt: null });
      }
      more = data.pagination.has_next;
      if (more && items.length === 0) throw new Error('Tapas returned an empty page');
    }
    return { title, coverUrl: metaContent(info, 'og:image'), chapters, type: / \| Tapas Web Novels$/.test(heading) ? 'novel' : 'manhwa' };
  },
};
