import { expect, test } from 'vitest';
import { parseSeriesUrl } from '@/lib/adapters/parse-url';

test('parses supported series URLs', () => {
  expect(parseSeriesUrl('https://asurascans.com/series/solo-leveling-123')).toEqual({
    siteId: 'asura',
    slug: 'solo-leveling-123',
    type: 'manhwa',
  });
  expect(parseSeriesUrl('https://asurascans.com/comics/damn-reincarnation')).toEqual({
    siteId: 'asura',
    slug: 'damn-reincarnation',
    type: 'manhwa',
  });
  expect(parseSeriesUrl('https://chikari.moe/series/my-novel')).toEqual({
    siteId: 'chikari',
    slug: 'my-novel',
    type: 'manhwa',
  });
  expect(parseSeriesUrl('https://mangadex.org/title/11111111-1111-1111-1111-111111111111/solo-leveling')).toEqual({
    siteId: 'mangadex',
    slug: '11111111-1111-1111-1111-111111111111',
    type: 'manhwa',
  });
});

test('parses WEBTOON, Tapas, Manta and Royal Road links', () => {
  const id = (u: string) => { const p = parseSeriesUrl(u); return p && `${p.siteId}/${p.slug}/${p.type}`; };
  expect(id('https://www.webtoons.com/en/fantasy/tower-of-god/list?title_no=95')).toBe('webtoon/95/manhwa');
  expect(id('https://m.webtoons.com/en/canvas/force-of-nature/list?title_no=385503')).toBe('webtoon/canvas-385503/manhwa');
  expect(id('https://www.webtoons.com/fr/fantasy/tower-of-god/list?title_no=95')).toBeNull();
  expect(id('https://tapas.io/series/solo-leveling-comic/info')).toBe('tapas/solo-leveling-comic/manhwa');
  expect(id('https://manta.net/en/series/under-the-oak-tree?seriesId=1255')).toBe('manta/1255/manhwa');
  expect(id('https://manta.net/series/1255')).toBe('manta/1255/manhwa');
  expect(id('https://manta.net/en/series/under-the-oak-tree')).toBeNull();
  expect(id('https://www.royalroad.com/fiction/21220/mother-of-learning')).toBe('royalroad/21220/novel');
  expect(id('https://royalroad.com.evil.test/fiction/21220')).toBeNull();
});

test('parses Vortex Scans series and chapter links', () => {
  const vortex = { siteId: 'vortex', slug: 'i-am-the-fated-villain', type: 'manhwa' };
  expect(parseSeriesUrl('https://vortexscans.org/series/i-am-the-fated-villain')).toEqual(vortex);
  expect(parseSeriesUrl('https://vortexscans.com/series/i-am-the-fated-villain/chapter-379')).toEqual(vortex);
  expect(parseSeriesUrl('https://vortexscans.org/series')).toBeNull();
  expect(parseSeriesUrl("https://vortexscans.org/series/god's-gambit")?.slug).toBe("god's-gambit");
  expect(parseSeriesUrl('https://vortexscans.org/series/blood-rain%3A-zero')?.slug).toBe('blood-rain:-zero');
  for (const bad of ['a%2Fb', 'a%', '%22x', '%2e%2e%2fapi']) expect(parseSeriesUrl(`https://vortexscans.org/series/${bad}`)).toBeNull();
});

test('returns null for plain text or unknown sites', () => {
  expect(parseSeriesUrl('omniscient reader')).toBeNull();
  expect(parseSeriesUrl('https://example.com/series/foo')).toBeNull();
  expect(parseSeriesUrl('https://mangadex.org/title/not-a-uuid')).toBeNull();
});
