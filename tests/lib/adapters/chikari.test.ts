import { expect, test } from 'vitest';
import { adapters } from '@/lib/adapters';

const BASE = 'https://chikari.moe';
const chikari = adapters.chikari;
// 250 chapters served newest first, 100 per page, like the real API.
const all = Array.from({ length: 250 }, (_, i) => ({ number: 250 - i, lang: 'en', created_at: '2026-12-01T00:00:00Z' }));
const calls: string[] = [];
const stub = async (url: string) => {
  calls.push(url);
  const u = new URL(url);
  if (u.pathname === '/api/series') return JSON.stringify({ items: [
    { slug: 'solo-leveling', title: 'Solo Leveling', type: 'manhwa', medium: 'comic', cover_url: 'https://cdn.irakich.st/series/5/cover.webp' },
    { slug: 'some-novel', title: 'Some Novel', type: 'novel', medium: 'novel', cover_url: null },
  ] });
  if (u.pathname.endsWith('/chapters')) {
    const off = Number(u.searchParams.get('offset'));
    return JSON.stringify({ items: all.slice(off, off + 100), total: all.length, limit: 100, offset: off });
  }
  if (u.pathname === '/api/series/solo-leveling') return JSON.stringify({ slug: 'solo-leveling', title: 'Solo Leveling', type: 'manhwa', cover_url: 'https://c/x.webp' });
  throw new Error('unexpected ' + url);
};

test('fetchSeries pages through every chapter, oldest to newest', async () => {
  const s = await chikari.fetchSeries(BASE, 'solo-leveling', stub);
  expect(s.title).toBe('Solo Leveling');
  expect(s.chapters).toHaveLength(250);
  expect(s.chapters[0]).toEqual({ sourceChapterId: '1', label: 'Chapter 1', path: '/series/solo-leveling/1', publishedAt: '2026-12-01T00:00:00Z' });
  expect(s.chapters.at(-1)!.path).toBe('/series/solo-leveling/250');
  expect(calls.filter((c) => c.includes('/chapters')).length).toBe(3);
});

test('search maps results and spots novels', async () => {
  const r = await chikari.search!(BASE, 's', stub);
  expect(r).toEqual([
    { slug: 'solo-leveling', title: 'Solo Leveling', type: 'manhwa', coverUrl: 'https://cdn.irakich.st/series/5/cover.webp' },
    { slug: 'some-novel', title: 'Some Novel', type: 'novel', coverUrl: null },
  ]);
});
