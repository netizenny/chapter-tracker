import { expect, test, vi } from 'vitest';
import type { Adapter } from '@/lib/adapters';
import { BlockedError } from '@/lib/adapters/http';
import { applyResult, runChecker, selectSeriesToCheck } from '@/lib/checker';
import { fakeDb, seriesRow } from '../helpers/fake-db';

const WED = new Date('2026-12-16T10:00:00Z');
const FIRST_RUN_OF_DAY = new Date('2026-12-16T00:30:00Z');
const ok = (ids: string[]) => ({ kind: 'ok' as const, title: 'T', coverUrl: null, chapters: ids.map((id) => ({ sourceChapterId: id, label: id, path: `/${id}`, publishedAt: null })) });

test('cloud selects followed, unblocked series on enabled sites', async () => {
  const keep = seriesRow();
  const db = fakeDb([keep, seriesRow({ follower_count: 0 }), seriesRow({ blocked_in_cloud: true }), seriesRow({ site_enabled: false })]);
  expect((await selectSeriesToCheck(db, 'cloud', WED)).map((s) => s.id)).toEqual([keep.id]);
});

test('pc selects only blocked series', async () => {
  const blocked = seriesRow({ blocked_in_cloud: true });
  const db = fakeDb([seriesRow(), blocked]);
  expect((await selectSeriesToCheck(db, 'pc', WED)).map((s) => s.id)).toEqual([blocked.id]);
});

test('cloud retries blocked series on the first run of each day', async () => {
  const db = fakeDb([seriesRow(), seriesRow({ blocked_in_cloud: true })]);
  expect(await selectSeriesToCheck(db, 'cloud', FIRST_RUN_OF_DAY)).toHaveLength(2);
  const justTried = seriesRow({ blocked_in_cloud: true, last_checked_at: new Date(FIRST_RUN_OF_DAY.getTime() - 15 * 60_000).toISOString() });
  expect(await selectSeriesToCheck(fakeDb([justTried]), 'cloud', FIRST_RUN_OF_DAY)).toHaveLength(0);
});

test('chapter ids changing wholesale is an error, not a removal of everything', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  const ids = Array.from({ length: 20 }, (_, i) => `old${i}`);
  await applyResult(db, s, ok(ids), 'cloud', WED);
  await applyResult(db, s, ok(ids.map((x) => x.replace('old', 'new'))), 'cloud', WED);
  expect(db.series[0].last_error).toMatch(/ids changed/);
  expect(db.chapters.filter((c) => c.removed)).toHaveLength(0);
  expect(db.chapters).toHaveLength(20);
});

test('cloud blocked result sets blocked_in_cloud', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, { kind: 'blocked' }, 'cloud', WED);
  expect(db.series[0]).toMatchObject({ blocked_in_cloud: true, last_checked_at: WED.toISOString() });
});

test('ok with a new chapter sets last_new_chapter_at and last_success_at', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, ok(['a']), 'cloud', WED);
  expect(db.series[0].last_new_chapter_at).toBeNull(); // first fetch is backfill
  await applyResult(db, s, ok(['a', 'b']), 'cloud', WED);
  expect(db.series[0]).toMatchObject({ last_new_chapter_at: WED.toISOString(), last_success_at: WED.toISOString(), last_error: null });
  expect(db.chapters.map((c) => [c.source_chapter_id, c.is_backfill])).toEqual([['a', true], ['b', false]]);
});

test('ok in cloud clears blocked_in_cloud; ok from pc keeps it', async () => {
  const s = seriesRow({ blocked_in_cloud: true }); const db = fakeDb([s]);
  await applyResult(db, s, ok(['a']), 'pc', WED);
  expect(db.series[0].blocked_in_cloud).toBe(true);
  await applyResult(db, s, ok(['a']), 'cloud', WED);
  expect(db.series[0].blocked_in_cloud).toBe(false);
});

test('removed chapter flags the series', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, ok(['a', 'b']), 'cloud', WED);
  await applyResult(db, s, ok(['a']), 'cloud', WED);
  expect(db.series[0].flagged).toBe(true);
  expect(db.chapters.find((c) => c.source_chapter_id === 'b')!.removed).toBe(true);
});

test('an empty list for a series that had chapters is an error, not a mass removal', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, ok(['a']), 'cloud', WED);
  await applyResult(db, s, ok([]), 'cloud', WED);
  expect(db.series[0].last_error).toMatch(/empty/);
  expect(db.chapters[0].removed).toBe(false);
});

test('error result records last_error without touching last_success_at', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, { kind: 'error', message: 'HTTP 500' }, 'cloud', WED);
  expect(db.series[0]).toMatchObject({ last_error: 'HTTP 500', last_success_at: null });
});

test('a site is skipped after 3 consecutive blocks', async () => {
  const fetchSeries = vi.fn(async () => { throw new BlockedError('u', 403); });
  const adapters: Record<string, Adapter> = { asura: { siteId: 'asura', search: async () => [], fetchSeries } };
  const list = [1, 2, 3, 4, 5].map((i) => seriesRow({ slug: `s${i}` }));
  const apply = vi.fn(async () => {});
  const stats = await runChecker(list, { adapters, http: async () => '', apply });
  expect(fetchSeries).toHaveBeenCalledTimes(3);
  expect(apply).toHaveBeenCalledTimes(3);
  expect(stats).toMatchObject({ blocked: 3, skipped: 2 });
});

test('series on a site with no adapter are skipped', async () => {
  const apply = vi.fn(async () => {});
  const stats = await runChecker([seriesRow({ site_id: 'reaper' })], { adapters: {}, http: async () => '', apply });
  expect(apply).not.toHaveBeenCalled();
  expect(stats.skipped).toBe(1);
});

test('a block seen by the web app does not park the series for everyone', async () => {
  const s = seriesRow(); const db = fakeDb([s]);
  await applyResult(db, s, { kind: 'blocked' }, 'web', WED);
  expect(db.series[0]).toMatchObject({ blocked_in_cloud: false, last_error: 'blocked from the web app' });
});

test('least recently checked series go first, blocked ones last', async () => {
  const at = (h: number) => new Date(WED.getTime() - h * 3600_000).toISOString();
  const recent = seriesRow({ last_checked_at: at(1) }), old = seriesRow({ last_checked_at: at(9) }), never = seriesRow();
  const blocked = seriesRow({ blocked_in_cloud: true });
  const list = await selectSeriesToCheck(fakeDb([blocked, recent, old, never]), 'cloud', FIRST_RUN_OF_DAY);
  expect(list.map((s) => s.id)).toEqual([never.id, old.id, recent.id, blocked.id]);
});

test('no series is started after the deadline', async () => {
  const fetchSeries = vi.fn(async () => ({ title: 'T', coverUrl: null, chapters: [] }));
  const adapters: Record<string, Adapter> = { asura: { siteId: 'asura', search: async () => [], fetchSeries } };
  const stats = await runChecker([seriesRow()], { adapters, http: async () => '', apply: async () => {}, deadline: Date.now() - 1 });
  expect(fetchSeries).not.toHaveBeenCalled();
  expect(stats.skipped).toBe(1);
});
