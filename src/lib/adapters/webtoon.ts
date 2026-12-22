import { metaContent } from './html';
import type { Adapter } from './index';

// WEBTOON's mobile site lists every episode as JSON. No search: robots.txt disallows it.
// Slugs are the title number, with "canvas-" in front for CANVAS (creator-published) series.
type ApiEpisode = { episodeNo: number; episodeTitle: string; viewerLink: string; exposureDateMillis: number };
const API_BASE = 'https://m.webtoons.com';

export const webtoon: Adapter = {
  siteId: 'webtoon',

  async fetchSeries(baseUrl, slug, http) {
    const canvas = slug.startsWith('canvas-');
    const id = encodeURIComponent(slug.replace(/^canvas-/, ''));
    const { result } = JSON.parse(await http(`${API_BASE}/api/v1/${canvas ? 'canvas' : 'webtoon'}/${id}/episodes?pageSize=2000`)) as { result: { episodeList: ApiEpisode[]; nextCursor?: number } };
    // A cut-off list would mark the missing episodes as removed.
    if (result.nextCursor) throw new Error('WEBTOON returned an incomplete episode list');
    const page = await http(new URL(`${canvas ? '/challenge' : ''}/episodeList?titleNo=${id}`, baseUrl).toString());
    const title = metaContent(page, 'og:title');
    if (!title) throw new Error('WEBTOON series page has no title');
    return {
      title,
      coverUrl: metaContent(page, 'og:image'),
      type: 'manhwa',
      chapters: result.episodeList
        .sort((a, b) => a.episodeNo - b.episodeNo)
        .map((e) => ({
          sourceChapterId: String(e.episodeNo),
          label: e.episodeTitle.trim() || `Episode ${e.episodeNo}`,
          path: e.viewerLink,
          publishedAt: new Date(e.exposureDateMillis).toISOString(),
        })),
    };
  },
};
