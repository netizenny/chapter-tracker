import { expect, test, vi } from 'vitest';
import type { Adapter } from '@/lib/adapters';
import { BlockedError } from '@/lib/adapters/http';
import { FOLLOW_CAP, FollowCapError, followSeries, type FollowDb } from '@/lib/follow';
import { fakeDb } from '../helpers/fake-db';

const NOW = new Date('2026-12-16T10:00:00Z');
const USER = 'u1';
const chapters = (n: number) => Array.from({ length: n }, (_, i) => ({ sourceChapterId: `c${i}`, label: `Ch ${i}`, path: `/c/${i}`, publishedAt: null }));
const asura = (fetchSeries: Adapter['fetchSeries']): Record<string, Adapter> => ({ asura: { siteId: 'asura', search: async () => [], fetchSeries } });
const okFetch = (n = 3) => vi.fn<Adapter['fetchSeries']>(async () => ({ title: 'Solo', coverUrl: 'https://c/x.webp', chapters: chapters(n) }));

function setup(opts: { capped?: boolean; siteEnabled?: boolean; followCount?: number } = {}) {
  const db = fakeDb();
  const follows: { userId: string; seriesId: string; pos: number | null }[] = [];
  const port: FollowDb = {
    checker: db,
    async getSite(id) { return id === 'asura' ? { id, name: 'Asura', base_url: 'https://asura.test', enabled: opts.siteEnabled ?? true } : null; },
    async findSeries(siteId, slug) { return db.series.find((s) => s.site_id === siteId && s.slug === slug) ?? null; },
    async countFollows(userId) { return opts.followCount ?? follows.filter((f) => f.userId === userId).length; },
    async isFollowing(userId, seriesId) { return follows.some((f) => f.userId === userId && f.seriesId === seriesId); },
    async createSeries(row) {
      const s = { ...row, id: crypto.randomUUID(), blocked_in_cloud: false, last_checked_at: null, last_success_at: null, last_new_chapter_at: null, last_error: null, flagged: false, base_url: 'https://asura.test', site_enabled: true, follower_count: 0 };
      db.series.push(s); return s;
    },
    async insertFollow(userId, seriesId, pos) {
      if (opts.capped) throw new FollowCapError();
      follows.push({ userId, seriesId, pos });
    },
  };
  return { db, port, follows };
}

test('following a new series backfills chapters and starts caught up', async () => {
  const { db, port, follows } = setup();
  const r = await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(okFetch(3)), http: async () => '', now: NOW });
  expect(r).toEqual({ ok: true, seriesId: db.series[0].id });
  expect(db.series[0]).toMatchObject({ title: 'Solo', type: 'manhwa', site_id: 'asura', slug: 'solo' });
  expect(db.chapters.every((c) => c.is_backfill)).toBe(true);
  expect(follows).toEqual([{ userId: USER, seriesId: db.series[0].id, pos: 2 }]);
});

test("startAt 'beginning' leaves everything unread", async () => {
  const { port, follows } = setup();
  await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa', startAt: 'beginning' }, { adapters: asura(okFetch()), http: async () => '', now: NOW });
  expect(follows[0].pos).toBeNull();
});

test('an existing, recently checked series is not re-fetched', async () => {
  const { db, port } = setup();
  const deps = { adapters: asura(okFetch()), http: async () => '', now: NOW };
  await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, deps);
  await followSeries(port, 'u2', { siteId: 'asura', slug: 'solo', type: 'manhwa' }, deps);
  expect(deps.adapters.asura.fetchSeries).toHaveBeenCalledTimes(1);
  expect(db.series).toHaveLength(1);
});

test('a stale series is re-checked before following so old chapters do not look new', async () => {
  const { db, port } = setup();
  const fetch = okFetch(3);
  await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(fetch), http: async () => '', now: NOW });
  fetch.mockResolvedValue({ title: 'Solo', coverUrl: null, chapters: chapters(5) });
  const later = new Date(NOW.getTime() + 4 * 3600_000);
  await followSeries(port, 'u2', { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(fetch), http: async () => '', now: later });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(db.chapters).toHaveLength(5);
});

test('cap reached maps to follow_cap_reached', async () => {
  const { port } = setup({ capped: true });
  const r = await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(okFetch()), http: async () => '', now: NOW });
  expect(r).toEqual({ ok: false, status: 409, error: 'follow_cap_reached' });
});

test('user already at follow cap is rejected before fetching or creating series', async () => {
  const { db, port } = setup({ followCount: FOLLOW_CAP });
  const fetch = okFetch();
  const r = await followSeries(port, USER, { siteId: 'asura', slug: 'new-series', type: 'manhwa' }, { adapters: asura(fetch), http: async () => '', now: NOW });
  expect(r).toEqual({ ok: false, status: 409, error: 'follow_cap_reached' });
  expect(fetch).not.toHaveBeenCalled();
  expect(db.series).toHaveLength(0);
});

test('unknown or disabled site is 400', async () => {
  const deps = { adapters: asura(okFetch()), http: async () => '', now: NOW };
  expect(await followSeries(setup().port, USER, { siteId: 'nope', slug: 's', type: 'manhwa' }, deps)).toMatchObject({ ok: false, status: 400 });
  expect(await followSeries(setup({ siteEnabled: false }).port, USER, { siteId: 'asura', slug: 's', type: 'manhwa' }, deps)).toMatchObject({ ok: false, status: 400 });
});

test('a new series whose source is blocked is not created', async () => {
  const { db, port } = setup();
  const r = await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(async () => { throw new BlockedError('u', 403); }), http: async () => '', now: NOW });
  expect(r).toEqual({ ok: false, status: 502, error: 'source_unavailable' });
  expect(db.series).toHaveLength(0);
});

test('the type the site reports wins over the guess from a pasted link', async () => {
  const { db, port } = setup();
  const fetch = okFetch();
  fetch.mockResolvedValue({ title: 'Solo', coverUrl: null, chapters: chapters(1), type: 'novel' });
  await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(fetch), http: async () => '', now: NOW });
  expect(db.series[0].type).toBe('novel');
});

test('a backup restores the reading position, never past the newest chapter', async () => {
  const run = async (lastRead: number | null) => {
    const { port, follows } = setup();
    await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa', startAt: 'latest', lastRead }, { adapters: asura(okFetch(3)), http: async () => '', now: NOW });
    return follows[0].pos;
  };
  expect(await run(1)).toBe(1);
  expect(await run(99)).toBe(2);
  expect(await run(null)).toBeNull();
});

test('a series already followed is fine at the cap, without an insert or a fetch', async () => {
  const { db, port, follows } = setup({ capped: true, followCount: FOLLOW_CAP });
  const s = await port.createSeries({ site_id: 'asura', slug: 'solo', title: 'Solo', cover_url: null, type: 'manhwa' });
  follows.push({ userId: USER, seriesId: s.id, pos: 1 });
  const fetch = okFetch();
  expect(await followSeries(port, USER, { siteId: 'asura', slug: 'solo', type: 'manhwa' }, { adapters: asura(fetch), http: async () => '', now: NOW })).toEqual({ ok: true, seriesId: db.series[0].id });
  expect(fetch).not.toHaveBeenCalled();
  expect(follows).toEqual([{ userId: USER, seriesId: s.id, pos: 1 }]);
});
