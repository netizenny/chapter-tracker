import { decodeEntities } from './html';
import type { Adapter } from './index';

// Royal Road's RSS feed: the newest 10 chapters only, so older ones are unknown and the result is `partial`.
// Its HTML pages (search, covers, the full list) refuse automated requests. Slugs are the fiction id.
const tag = (xml: string, name: string) =>
  decodeEntities((xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1] ?? '').replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1')).trim();

export const royalroad: Adapter = {
  siteId: 'royalroad',

  async fetchSeries(baseUrl, slug, http) {
    const xml = await http(new URL(`/fiction/syndication/${encodeURIComponent(slug)}`, baseUrl).toString());
    const [channel, ...items] = xml.split('<item>');
    const title = tag(channel, 'title');
    if (!title) throw new Error('Royal Road feed has no title');
    const chapters = items.map((item) => {
      const id = tag(item, 'guid');
      const at = Date.parse(tag(item, 'pubDate'));
      if (!/^\d+$/.test(id) || Number.isNaN(at)) throw new Error('Royal Road feed not understood');
      const name = tag(item, 'title');
      return { sourceChapterId: id, label: name.startsWith(`${title} - `) ? name.slice(title.length + 3) : name || 'Chapter', path: `/fiction/chapter/${id}`, publishedAt: new Date(at).toISOString() };
    });
    return { title, coverUrl: null, chapters: chapters.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt)), type: 'novel', partial: true };
  },
};
