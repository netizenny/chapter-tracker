import { expect, test } from 'vitest';
import { groupDashboard, seriesStatus, type DashboardRow } from '@/lib/dashboard';

const NOW = new Date('2026-12-16T12:00:00Z');
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const row = (over: Partial<DashboardRow>): DashboardRow => ({
  series_id: crypto.randomUUID(), title: 'T', cover_url: null, type: 'manhwa', site_id: 'asura', base_url: 'https://a.test',
  blocked_in_cloud: false, last_success_at: hoursAgo(1), last_new_chapter_at: null, flagged: false,
  last_read_position: 0, previous_read_position: null, unread: 0, next_position: null, next_label: null, next_path: null, ...over,
});

test('fresh holds unread series newest update first; caughtUp sorted by title', () => {
  const old = row({ title: 'Old', unread: 2, last_new_chapter_at: hoursAgo(10) });
  const recent = row({ title: 'Recent', unread: 1, last_new_chapter_at: hoursAgo(1) });
  const z = row({ title: 'zeta' }), a = row({ title: 'Alpha' });
  const g = groupDashboard([old, z, recent, a]);
  expect(g.fresh.map((r) => r.title)).toEqual(['Recent', 'Old']);
  expect(g.caughtUp.map((r) => r.title)).toEqual(['Alpha', 'zeta']);
});

test('status is down after 24h without a successful check', () => {
  expect(seriesStatus(row({ last_success_at: hoursAgo(25) }), NOW)).toBe('down');
  expect(seriesStatus(row({ last_success_at: null }), NOW)).toBe('down');
});

test('status is pc when blocked in cloud but recently checked; ok otherwise', () => {
  expect(seriesStatus(row({ blocked_in_cloud: true, last_success_at: hoursAgo(1) }), NOW)).toBe('pc');
  expect(seriesStatus(row({}), NOW)).toBe('ok');
});
