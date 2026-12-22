import { expect, test, vi } from 'vitest';
import type { Adapter } from '@/lib/adapters';
import { BlockedError } from '@/lib/adapters/http';
import { parseQuery, searchAll } from '@/lib/search';

const site = (id: string) => ({ id, name: id, base_url: `https://${id}.test`, enabled: true });
const adapter = (search?: Adapter['search']): Adapter => ({ siteId: 'x', search, fetchSeries: async () => ({ title: '', coverUrl: null, chapters: [] }) });

test('query must be 1-100 chars after trimming', () => {
  expect(parseQuery('   ')).toBeNull();
  expect(parseQuery(' s ')).toBe('s');
  expect(parseQuery(null)).toBeNull();
  expect(parseQuery('x'.repeat(101))).toBeNull();
  expect(parseQuery('  solo  ')).toBe('solo');
});

test('a blocked site is reported unavailable while others return results', async () => {
  const r = await searchAll([site('a'), site('b')], 'solo', {
    http: async () => '',
    adapters: {
      a: adapter(async () => { throw new BlockedError('u', 403); }),
      b: adapter(async () => [{ slug: 's', title: 'Solo', coverUrl: null, type: 'manhwa' }]),
    },
  });
  expect(r.sites).toEqual([
    { siteId: 'a', siteName: 'a', ok: false, error: 'unavailable' },
    { siteId: 'b', siteName: 'b', ok: true, results: [{ slug: 's', title: 'Solo', coverUrl: null, type: 'manhwa' }] },
  ]);
});

test('logs why a site failed, without the search words', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await searchAll([site('a')], 'solo', {
    http: async () => '',
    adapters: { a: adapter(async () => { throw new BlockedError('https://a.test/api?q=solo', 403); }) },
  });
  expect(log).toHaveBeenCalledWith('search a failed:', 'blocked (403) https://a.test/api', '');
  log.mockRestore();
});

test('a slow site times out as unavailable', async () => {
  const r = await searchAll([site('a')], 'solo', {
    http: async () => '', timeoutMs: 50,
    adapters: { a: adapter(() => new Promise(() => {})) },
  });
  expect(r.sites[0]).toMatchObject({ ok: false, error: 'unavailable' });
});

test('disabled sites and sites without an adapter are left out', async () => {
  const r = await searchAll([site('a'), { ...site('b'), enabled: false }, site('c')], 'solo', {
    http: async () => '', adapters: { a: adapter(async () => []) , b: adapter(async () => []) },
  });
  expect(r.sites.map((s) => s.siteId)).toEqual(['a']);
});

test('a site whose adapter cannot search is left out instead of showing no matches', async () => {
  const r = await searchAll([site('a')], 'solo', { http: async () => '', adapters: { a: adapter() } });
  expect(r.sites).toEqual([]);
});

test('sanitizes unsafe coverUrl values in search results', async () => {
  const r = await searchAll([site('a')], 'solo', {
    http: async () => '',
    adapters: {
      a: adapter(async () => [
        { slug: 'ok', title: 'OK', coverUrl: 'https://cdn.example.com/1.jpg', type: 'manhwa' },
        { slug: 'http', title: 'HTTP', coverUrl: 'http://cdn.example.com/2.jpg', type: 'manhwa' },
        { slug: 'js', title: 'JS', coverUrl: 'javascript:alert(1)', type: 'manhwa' },
        { slug: 'priv', title: 'Priv', coverUrl: 'https://127.0.0.1/3.jpg', type: 'manhwa' },
      ]),
    },
  });
  expect(r.sites[0]).toEqual({
    siteId: 'a',
    siteName: 'a',
    ok: true,
    results: [
      { slug: 'ok', title: 'OK', coverUrl: 'https://cdn.example.com/1.jpg', type: 'manhwa' },
      { slug: 'http', title: 'HTTP', coverUrl: null, type: 'manhwa' },
      { slug: 'js', title: 'JS', coverUrl: null, type: 'manhwa' },
      { slug: 'priv', title: 'Priv', coverUrl: null, type: 'manhwa' },
    ],
  });
});
