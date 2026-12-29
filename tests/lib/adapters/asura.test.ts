import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { adapters, chapterUrl } from '@/lib/adapters';

const fx = (f: string) => readFileSync(`tests/fixtures/asura/${f}`, 'utf8');
const BASE = 'https://asurascans.com';
const stub = (chapters = fx('chapters.json')) => async (url: string) => {
  if (url.includes('/api/search')) return fx('search.json');
  if (url.endsWith('/chapters')) return chapters;
  if (url.includes('/api/series/')) return fx('series.json');
  throw new Error('unexpected ' + url);
};
const asura = adapters.asura;

test('fetchSeries returns chapters oldest to newest with site-relative paths', async () => {
  const s = await asura.fetchSeries(BASE, 'bad-born-blood', stub());
  expect(s.title).toBe('Bad Born Blood');
  expect(s.coverUrl).toMatch(/^https:\/\//);
  expect(s.chapters.length).toBeGreaterThan(100);
  expect(s.chapters[0].label).toBe('Chapter 1');
  expect(s.chapters.at(-1)!.label).toBe('Chapter 111');
  for (const c of s.chapters) expect(c.path).toMatch(/^\/comics\/bad-born-blood-[a-z0-9]+\/chapter\//);
  expect(s.chapters.at(-1)!.path).toBe('/comics/bad-born-blood-a2cee785/chapter/111');
  expect(new Set(s.chapters.map((c) => c.sourceChapterId)).size).toBe(s.chapters.length);
});

test('premium and still-early-access chapters are left out', async () => {
  const data = JSON.parse(fx('chapters.json'));
  data.data[0].early_access_until = '2099-01-01T00:00:00Z';
  data.data[1].is_premium = true;
  const s = await asura.fetchSeries(BASE, 'bad-born-blood', stub(JSON.stringify(data)));
  expect(s.chapters.at(-1)!.label).toBe('Chapter 109');
});

test('search maps API results', async () => {
  const r = await asura.search!(BASE, 'bad born', stub());
  expect(r[0]).toEqual({
    slug: 'bad-born-blood', title: 'Bad Born Blood', type: 'manhwa',
    coverUrl: expect.stringMatching(/^https:\/\//),
  });
});

test('chapterUrl rebuilds links on a new domain', () => {
  expect(chapterUrl('https://new-domain.com', '/comics/x/chapter/5')).toBe('https://new-domain.com/comics/x/chapter/5');
  expect(chapterUrl('https://new-domain.com/', '/comics/x/chapter/5')).toBe('https://new-domain.com/comics/x/chapter/5');
});

test('fetchSeries also reads a series wrapped in data', async () => {
  const wrapped = JSON.stringify({ data: JSON.parse(fx('series.json')) });
  const http = async (url: string) => (url.endsWith('/chapters') ? fx('chapters.json') : wrapped);
  expect(await asura.fetchSeries(BASE, 'bad-born-blood', http)).toEqual(await asura.fetchSeries(BASE, 'bad-born-blood', stub()));
  await expect(asura.fetchSeries(BASE, 'x', async () => '{}')).rejects.toThrow('not understood');
});

test('a search without matches is empty, not an error', async () => {
  expect(await asura.search!('https://asurascans.com', 'zzz', async () => '{"data":null,"meta":{"per_page":20}}')).toEqual([]);
});
