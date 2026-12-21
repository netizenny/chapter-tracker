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

test('returns null for plain text or unknown sites', () => {
  expect(parseSeriesUrl('omniscient reader')).toBeNull();
  expect(parseSeriesUrl('https://example.com/series/foo')).toBeNull();
  expect(parseSeriesUrl('https://mangadex.org/title/not-a-uuid')).toBeNull();
});
