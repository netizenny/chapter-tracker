import { expect, test, vi } from 'vitest';
import { adapters } from '@/lib/adapters';

const from = (pages: Record<string, string>) => vi.fn(async (url: string) => {
  if (!(url in pages)) throw new Error('unexpected ' + url);
  return pages[url];
});
const urls = (...locs: string[]) => locs.map((l) => `<url><loc>${l}</loc></url>`).join('\n');
const V = 'https://vortexscans.org';
const vortex = (...slugs: string[]) => from({ [`${V}/series-sitemap.xml`]: urls(...slugs.map((s) => `${V}/series/${s}`)) });

test('vortex finds series, drops the random code and escapes covers', async () => {
  const http = from({ [`${V}/series-sitemap.xml`]:
    `<url><loc>${V}/series/king-of-the-octagon-5ntuxhrv</loc><image:image><image:loc>https://c.test/It&apos;s a.webp</image:loc></image:image></url>${urls(`${V}/series/ice-king-novel`, `${V}/series/god&apos;s-king`)}` });
  expect(await adapters.vortex.search!(V, 'king', http)).toEqual([
    { slug: 'king-of-the-octagon-5ntuxhrv', title: 'King Of The Octagon', coverUrl: "https://c.test/It's%20a.webp", type: 'manhwa' },
    { slug: "god's-king", title: 'Gods King', coverUrl: null, type: 'manhwa' },
    { slug: 'ice-king-novel', title: 'Ice King Novel', coverUrl: null, type: 'novel' },
  ]);
});

test('matches every word in any order, ignores punctuation, best match first', async () => {
  const http = vortex('return-of-the-heros-son', 'the-heros-return', 'heros-return', 'superheros-return');
  const find = async (q: string) => (await adapters.vortex.search!(V, q, http)).map((r) => r.slug);
  expect(await find("Hero's Return!")).toEqual(['heros-return', 'the-heros-return', 'return-of-the-heros-son']);
  expect(await find('heros ret')).toHaveLength(3);
  expect(await find('villain')).toEqual([]);
  expect(await find('!!')).toEqual([]);
  expect(http).toHaveBeenCalledTimes(1); // the list is reused
});

test('a failed or unreadable sitemap is an error and is tried again', async () => {
  const http = vi.fn(async () => '<html></html>');
  await expect(adapters.vortex.search!(V, 'a', http)).rejects.toThrow('not understood');
  await expect(adapters.vortex.search!(V, 'a', http)).rejects.toThrow('not understood');
  expect(http).toHaveBeenCalledTimes(2);
});

test('webtoon, tapas and manta results carry the slug their adapter follows', async () => {
  const W = 'https://www.webtoons.com';
  expect(await adapters.webtoon.search!(W, 'tower', from({
    [`${W}/sitemap.xml`]: `<sitemap><loc>${W}/en/sitemap_0.xml</loc></sitemap><sitemap><loc>${W}/fr/sitemap_0.xml</loc></sitemap>`,
    [`${W}/en/sitemap_0.xml`]: urls(`${W}/en/fantasy/tower-of-god/list?title_no=95`, `${W}/en/fantasy/tower-of-god/ep-1/viewer?title_no=95&amp;episode_no=1`, `${W}/en/canvas/my-own-tower/list?title_no=7`),
  }))).toMatchObject([{ slug: '95', title: 'Tower Of God' }, { slug: 'canvas-7' }]);
  const T = 'https://tapas.io';
  expect(await adapters.tapas.search!(T, 'solo', from({
    [`${T}/sitemap-novel.xml`]: urls(`${T}/series/Solo-Novel`), [`${T}/sitemap-comic.xml`]: urls(`${T}/series/Solo-Comic`),
  }))).toMatchObject([{ slug: 'Solo-Novel', type: 'novel' }, { slug: 'Solo-Comic', type: 'manhwa' }]);
  const M = 'https://manta.net';
  expect(await adapters.manta.search!(M, 'oak', from({
    [`${M}/sitemap.xml`]: urls(`${M}/en/series/under-the-oak-tree?seriesId=1255`, `${M}/es/series/oak?seriesId=9`, `${M}/en/series/oak/episodes/ep-1?episodeId=3`),
  }))).toMatchObject([{ slug: '1255', title: 'Under The Oak Tree' }]);
});
