import { expect, test } from 'vitest';
import { mangadex } from '@/lib/adapters/mangadex';

test('mangadex search parses titles and cover URLs', async () => {
  const http = async (url: string) => {
    expect(url).toContain('api.mangadex.org/manga?title=solo');
    return JSON.stringify({
      data: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          attributes: { title: { en: 'Solo Leveling' } },
          relationships: [{ type: 'cover_art', attributes: { fileName: 'cover.jpg' } }],
        },
        {
          id: '22222222-2222-2222-2222-222222222222',
          attributes: { title: { ja: 'JP' }, altTitles: [{ en: 'Alt Title' }] },
          relationships: [],
        },
      ],
    });
  };
  const results = await mangadex.search!('https://mangadex.org', 'solo', http);
  expect(results).toEqual([
    {
      slug: '11111111-1111-1111-1111-111111111111',
      title: 'Solo Leveling',
      coverUrl: 'https://uploads.mangadex.org/covers/11111111-1111-1111-1111-111111111111/cover.jpg.256.jpg',
      type: 'manhwa',
    },
    {
      slug: '22222222-2222-2222-2222-222222222222',
      title: 'Alt Title',
      coverUrl: null,
      type: 'manhwa',
    },
  ]);
});

test('mangadex fetchSeries deduplicates duplicate chapter releases', async () => {
  const http = async (url: string) => {
    if (url.includes('/feed?')) {
      return JSON.stringify({
        total: 3,
        data: [
          { id: 'c1', attributes: { chapter: '1', title: null, publishAt: '2026-01-01T00:00:00Z' } },
          { id: 'c1-dup', attributes: { chapter: '1', title: 'Group B', publishAt: '2026-01-02T00:00:00Z' } },
          { id: 'c2', attributes: { chapter: '2', title: null, publishAt: '2026-01-03T00:00:00Z' } },
        ],
      });
    }
    return JSON.stringify({
      data: {
        id: '11111111-1111-1111-1111-111111111111',
        attributes: { title: { en: 'Solo Leveling' } },
        relationships: [],
      },
    });
  };
  const out = await mangadex.fetchSeries('https://mangadex.org', '11111111-1111-1111-1111-111111111111', http);
  expect(out.title).toBe('Solo Leveling');
  expect(out.chapters.map((c) => [c.sourceChapterId, c.label, c.path])).toEqual([
    ['c1', 'Chapter 1', '/chapter/c1'],
    ['c2', 'Chapter 2', '/chapter/c2'],
  ]);
});
