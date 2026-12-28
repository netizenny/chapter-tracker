import { expect, test } from 'vitest';
import { adapters } from '@/lib/adapters';

const from = (pages: Record<string, unknown>) => async (url: string) => {
  if (!(url in pages)) throw new Error('unexpected ' + url);
  const body = pages[url];
  return typeof body === 'string' ? body : JSON.stringify(body);
};
const meta = (p: Record<string, string>) => Object.entries(p).map(([k, v]) => `<meta property="${k}" content="${v}" />`).join('\n');

test('webtoon lists episodes oldest first, for originals and canvas', async () => {
  const ep = (n: number) => ({ episodeNo: n, episodeTitle: `Ep. ${n}`, viewerLink: `/en/x/y/viewer?title_no=95&episode_no=${n}`, exposureDateMillis: 1404176400000 });
  const page = meta({ 'og:title': 'Tom &amp; Jin&#39;s', 'og:image': 'https://c.test/a.jpg?type=crop' });
  const original = await adapters.webtoon.fetchSeries('https://www.webtoons.com', '95', from({
    'https://m.webtoons.com/api/v1/webtoon/95/episodes?pageSize=2000': { result: { episodeList: [ep(2), ep(1)], nextCursor: 0 } },
    'https://www.webtoons.com/episodeList?titleNo=95': page,
  }));
  expect(original).toMatchObject({ title: "Tom & Jin's", coverUrl: 'https://c.test/a.jpg?type=crop' });
  expect(original.chapters.map((c) => c.label)).toEqual(['Ep. 1', 'Ep. 2']);
  expect(original.chapters[0]).toEqual({ sourceChapterId: '1', label: 'Ep. 1', path: '/en/x/y/viewer?title_no=95&episode_no=1', publishedAt: '2014-07-01T01:00:00.000Z' });
  const canvas = await adapters.webtoon.fetchSeries('https://www.webtoons.com', 'canvas-7', from({
    'https://m.webtoons.com/api/v1/canvas/7/episodes?pageSize=2000': { result: { episodeList: [ep(1)] } },
    'https://www.webtoons.com/challenge/episodeList?titleNo=7': page,
  }));
  expect(canvas.chapters).toHaveLength(1);
});

test('webtoon refuses a cut-off list, which would mark episodes removed', async () => {
  await expect(adapters.webtoon.fetchSeries('https://www.webtoons.com', '95', from({
    'https://m.webtoons.com/api/v1/webtoon/95/episodes?pageSize=2000': { result: { episodeList: [], nextCursor: 5 } },
  }))).rejects.toThrow('incomplete');
});

const tapasItem = (id: number, n: number, name: string) => `<li class="x" data-permalink="/episode/${id}"> <a class="info__label">Episode ${n}  \n </a> <a class="info__title">${name}</a> </li>`;
const tapasInfo = (kind: string) => meta({ 'og:title': `Read Solo | Tapas Web ${kind}`, 'og:image': 'https://c.test/s.jpg', 'al:ios:url': 'tapastic://series/9/info' });
const tapasPage = (n: number) => `https://tapas.io/series/9/episodes?page=${n}&sort=OLDEST&max_limit=20`;

test('tapas follows every page and names the episodes', async () => {
  const s = await adapters.tapas.fetchSeries('https://tapas.io', 'solo', from({
    'https://tapas.io/series/solo/info': tapasInfo('Comics'),
    [tapasPage(1)]: { data: { pagination: { has_next: true }, body: tapasItem(11, 1, 'It&#39;s on') } },
    [tapasPage(2)]: { data: { pagination: { has_next: false }, body: tapasItem(12, 2, 'Episode 2') } },
  }));
  expect(s).toMatchObject({ title: 'Solo', type: 'manhwa', coverUrl: 'https://c.test/s.jpg' });
  expect(s.chapters).toEqual([
    { sourceChapterId: '11', label: "Episode 1: It's on", path: '/episode/11', publishedAt: null },
    { sourceChapterId: '12', label: 'Episode 2', path: '/episode/12', publishedAt: null },
  ]);
});

test('tapas spots novels', async () => {
  const s = await adapters.tapas.fetchSeries('https://tapas.io', 'solo', from({
    'https://tapas.io/series/solo/info': tapasInfo('Novels'),
    [tapasPage(1)]: { data: { pagination: { has_next: false }, body: tapasItem(11, 1, 'One') } },
  }));
  expect(s).toMatchObject({ title: 'Solo', type: 'novel' });
});

test('tapas throws when its markup changes instead of returning a short list', async () => {
  await expect(adapters.tapas.fetchSeries('https://tapas.io', 'solo', from({
    'https://tapas.io/series/solo/info': tapasInfo('Novels'),
    [tapasPage(1)]: { data: { pagination: { has_next: true }, body: '<div>new layout</div>' } },
  }))).rejects.toThrow('empty page');
});

test('manta hides episodes that are not out yet and spots novels', async () => {
  const s = await adapters.manta.fetchSeries('https://manta.net', '5', from({
    'https://manta.net/front/v1/series/5': { data: { type: 40, data: { title: { en: 'Oak' } }, image: { '1280x1840_480': { downloadUrl: 'https://c.test/o.jpg' } }, episodes: [
      { id: 3, ord: 3, openAt: '2999-01-01T00:00:00+00:00', data: { title: 'Later' } },
      { id: 2, ord: 2, openAt: '2021-01-02T00:00:00+00:00', data: null },
      { id: 1, ord: 1, openAt: '2021-01-01T00:00:00+00:00', data: { title: 'S1 Episode 1' } },
    ] } },
  }));
  expect(s).toMatchObject({ title: 'Oak', type: 'novel', coverUrl: 'https://c.test/o.jpg' });
  expect(s.chapters.map((c) => [c.label, c.path])).toEqual([['S1 Episode 1', '/en/episodes/1'], ['Episode 2', '/en/episodes/2']]);
});

test('royal road reads its feed oldest first and says it is partial', async () => {
  const item = (id: number, name: string, day: string) => `<item><title>A &amp; B - ${name}</title><guid isPermaLink="false">${id}</guid><pubDate>${day} 2023 17:47:41 GMT</pubDate></item>`;
  const s = await adapters.royalroad.fetchSeries('https://www.royalroad.com', '1', from({
    'https://www.royalroad.com/fiction/syndication/1': `<rss><channel><title>A &amp; B</title>${item(8, '2. Next', 'Fri, 07 Jul')}${item(7, '1. Start', 'Thu, 06 Jul')}</channel></rss>`,
  }));
  expect(s).toMatchObject({ title: 'A & B', type: 'novel', partial: true });
  expect(s.chapters).toEqual([
    { sourceChapterId: '7', label: '1. Start', path: '/fiction/chapter/7', publishedAt: '2023-07-06T17:47:41.000Z' },
    { sourceChapterId: '8', label: '2. Next', path: '/fiction/chapter/8', publishedAt: '2023-07-07T17:47:41.000Z' },
  ]);
});

const vortexChapter = (id: number, n: number, title: string, day: string) =>
  `$R[${id}]={id:${id},slug:"chapter-${n}",number:${n},title:${title},chapterStatus:"PUBLIC",featuredImage:"",createdAt:"2026-12-${day}T00:00:00.000Z",isLocked:!0}`;
const vortexPage = (total: number) => `<script>post:$R[1]={id:9,slug:"a",postTitle:"A \\"B\\" \\x3C3",postContent:"x",featuredImage:"https://c.test/a.png",seriesType:"NOVEL"},initialChapters:$R[2]=[`
  + [vortexChapter(12, 2, '"It\\x27s {on}"', '13'), vortexChapter(11, 1.5, 'null', '14'), vortexChapter(10, 1, '""', '15')].join(',')
  + `],totalChapterCount:${total},recommendations:$R[3]=[$R[4]={id:7,slug:"z",postTitle:"Z",featuredImage:"https://c.test/z.png",seriesType:"MANHWA",chapters:[${vortexChapter(99, 9, '""', '16')}]}]</script>`;

test('vortex orders chapters by number and ignores recommended series', async () => {
  const s = await adapters.vortex.fetchSeries('https://vortexscans.org', 'a', from({ 'https://vortexscans.org/series/a': vortexPage(3) }));
  expect(s).toMatchObject({ title: 'A "B" <3', type: 'novel', coverUrl: 'https://c.test/a.png' });
  expect(s.chapters.map((c) => c.label)).toEqual(['Chapter 1', 'Chapter 1.5', "Chapter 2: It's {on}"]);
  expect(s.chapters[0]).toEqual({ sourceChapterId: '10', label: 'Chapter 1', path: '/series/a/chapter-1', publishedAt: '2026-12-15T00:00:00.000Z' });
});

test('vortex refuses a cut-off list or a changed page', async () => {
  await expect(adapters.vortex.fetchSeries('https://vortexscans.org', 'a', from({ 'https://vortexscans.org/series/a': vortexPage(4) }))).rejects.toThrow('3 of 4');
  await expect(adapters.vortex.fetchSeries('https://vortexscans.org', 'a', from({ 'https://vortexscans.org/series/a': '<html></html>' }))).rejects.toThrow('not understood');
});
