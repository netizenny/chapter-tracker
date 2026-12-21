import { expect, test } from 'vitest';
import type { Adapter } from '@/lib/adapters';
import { BlockedError } from '@/lib/adapters/http';
import { parseQuery, searchAll } from '@/lib/search';

const site = (id: string) => ({ id, name: id, base_url: `https://${id}.test`, enabled: true });
const adapter = (search: Adapter['search']): Adapter => ({ siteId: 'x', search, fetchSeries: async () => ({ title: '', coverUrl: null, chapters: [] }) });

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
