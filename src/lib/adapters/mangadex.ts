import type { Adapter, FetchedChapter } from './index';

// MangaDex official public JSON API.
const API_BASE = 'https://api.mangadex.org';
const COVER_BASE = 'https://uploads.mangadex.org/covers';
const PAGE = 100;
const MAX_PAGES = 30; // 3000 chapters; prevents runaway pagination

type MdRelationship = { type: string; attributes?: { fileName?: string } };
type MdManga = {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles?: Record<string, string>[];
  };
  relationships?: MdRelationship[];
};
type MdChapter = {
  id: string;
  attributes: {
    chapter: string | null;
    title: string | null;
    publishAt: string | null;
  };
};

function pickTitle(m: MdManga): string {
  const t = m.attributes.title ?? {};
  if (t.en) return t.en;
  const altEn = m.attributes.altTitles?.find((a) => a.en)?.en;
  if (altEn) return altEn;
  const first = Object.values(t)[0];
  return first || 'Untitled';
}

function pickCover(m: MdManga): string | null {
  const rel = m.relationships?.find((r) => r.type === 'cover_art');
  const fileName = rel?.attributes?.fileName;
  return fileName ? `${COVER_BASE}/${encodeURIComponent(m.id)}/${encodeURIComponent(fileName)}.256.jpg` : null;
}

export const mangadex: Adapter = {
  siteId: 'mangadex',

  async search(_baseUrl, query, http) {
    const url = `${API_BASE}/manga?title=${encodeURIComponent(query)}&limit=20&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica`;
    const body = JSON.parse(await http(url)) as { data?: MdManga[] };
    return (body.data ?? []).map((m) => ({
      slug: m.id,
      title: pickTitle(m),
      coverUrl: pickCover(m),
      type: 'manhwa' as const,
    }));
  },

  async fetchSeries(_baseUrl, slug, http) {
    const mangaBody = JSON.parse(await http(`${API_BASE}/manga/${encodeURIComponent(slug)}?includes[]=cover_art`)) as { data: MdManga };
    const manga = mangaBody.data;
    const raw: MdChapter[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const feedUrl = `${API_BASE}/manga/${encodeURIComponent(slug)}/feed?translatedLanguage[]=en&order[chapter]=asc&limit=${PAGE}&offset=${page * PAGE}`;
      const body = JSON.parse(await http(feedUrl)) as { data?: MdChapter[]; total?: number };
      const items = body.data ?? [];
      raw.push(...items);
      if (items.length < PAGE || (typeof body.total === 'number' && raw.length >= body.total)) break;
    }

    // Deduplicate by chapter number (keeping the first release) so multiple scan groups don't double-count unread chapters.
    const seen = new Set<string>();
    const chapters: FetchedChapter[] = [];
    for (const c of raw) {
      const key = c.attributes.chapter ? `ch:${c.attributes.chapter}` : `id:${c.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = c.attributes.chapter
        ? `Chapter ${c.attributes.chapter}`
        : c.attributes.title?.trim() || 'Oneshot';
      chapters.push({
        sourceChapterId: c.id,
        label,
        path: `/chapter/${c.id}`,
        publishedAt: c.attributes.publishAt ?? null,
      });
    }
    return { title: pickTitle(manga), coverUrl: pickCover(manga), chapters };
  },
};
