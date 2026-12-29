import { decodeEntities } from './html';
import type { Adapter } from './index';
import { decodeSlug } from './parse-url';
import { searchSitemap } from './sitemap';

// Vortex Scans' API refuses automated requests and robots.txt disallows /api, so this reads the series page.
// The page embeds its data as JavaScript, newest chapter first. Search uses the sitemap. Locked chapters are listed too.
const STR = String.raw`"(?:[^"\\]|\\.)*"`;
const POST = new RegExp(String.raw`post:\$R\[\d+\]=\{id:\d+,slug:"[^"]*",postTitle:(${STR})`);
const CHAPTER = new RegExp(String.raw`\{id:(\d+),slug:"([\w.-]+)",number:([\d.]+),title:(${STR}|null),[^{}]*?createdAt:"([^"]+)"`, 'g');

/** Reads a JavaScript string literal; JSON has no \xNN escape. */
const str = (literal: string): string =>
  JSON.parse(literal.replace(/\\(?:x([0-9a-f]{2})|.)/gi, (all, hex) => (hex ? `\\u00${hex}` : all)));

export const vortex: Adapter = {
  siteId: 'vortex',

  search(baseUrl, query, http) {
    return searchSitemap('vortex', query, http, async () => {
      const xml = await http(new URL('/series-sitemap.xml', baseUrl).toString(), 'application/xml');
      return xml.split('<url>').flatMap((entry) => {
        const slug = decodeSlug(decodeEntities(entry.match(/<loc>[^<]*\/series\/([^/<]+)<\/loc>/)?.[1] ?? ''));
        if (!slug) return [];
        const cover = entry.match(/<image:loc>([^<]*)</)?.[1];
        return [{
          slug,
          name: slug.replace(/-(?=[a-z]*\d)(?=\d*[a-z])[a-z\d]{8}$/, ''), // older slugs end in a random code
          coverUrl: cover ? encodeURI(decodeEntities(cover)) : null,
          type: slug.endsWith('-novel') ? ('novel' as const) : ('manhwa' as const),
        }];
      });
    });
  },

  async fetchSeries(baseUrl, slug, http) {
    const html = await http(new URL(`/series/${encodeURIComponent(slug)}`, baseUrl).toString(), 'text/html');
    const post = html.match(POST);
    const listAt = html.indexOf('initialChapters:');
    const total = html.slice(listAt).match(/totalChapterCount:(\d+)/);
    if (!post || listAt < 0 || !total) throw new Error('Vortex series page not understood');

    // Recommended series follow the list and use the same field names, so read only what comes before each marker.
    const info = html.slice(post.index, listAt);
    const list = html.slice(listAt, listAt + total.index!);
    const chapters = [...list.matchAll(CHAPTER)]
      .map(([, id, chapterSlug, number, title, createdAt]) => ({ id, chapterSlug, number: Number(number), title: title === 'null' ? '' : str(title).trim(), createdAt }))
      .sort((a, b) => a.number - b.number);
    // A cut-off list would mark the missing chapters as removed.
    if (chapters.length !== Number(total[1])) throw new Error(`Vortex chapter list is incomplete (${chapters.length} of ${total[1]})`);

    const cover = info.match(new RegExp(`featuredImage:(${STR})`))?.[1];
    return {
      title: str(post[1]).trim(),
      coverUrl: cover ? str(cover) : null,
      type: info.includes('seriesType:"NOVEL"') ? 'novel' : 'manhwa',
      chapters: chapters.map((c) => ({
        sourceChapterId: c.id,
        label: `Chapter ${c.number}${c.title ? `: ${c.title}` : ''}`,
        path: `/series/${encodeURIComponent(slug)}/${c.chapterSlug}`,
        publishedAt: c.createdAt,
      })),
    };
  },
};
