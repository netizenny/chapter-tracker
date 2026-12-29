import { expect, test } from 'vitest';
import { digestItems, isDigestDue, renderDigest, renderWebhookText, webhookBody } from '@/lib/digest';
import type { Chapter, Series } from '@/lib/types';

const s = (over: Partial<Parameters<typeof isDigestDue>[0]> = {}) =>
  ({ email_enabled: true, digest_hour: 21, timezone: 'Pacific/Auckland', last_digest_at: null, ...over });

test('due at the local digest hour on the NZ DST-end day', () => {
  // 5 Apr 2026: NZ leaves daylight time at 03:00; 09:30Z is 21:30 NZST (UTC+12).
  expect(isDigestDue(s(), new Date('2026-04-05T09:30:00Z'))).toBe(true);
  expect(isDigestDue(s(), new Date('2026-04-05T08:30:00Z'))).toBe(false);
});

test('a late run later the same evening still sends', () => {
  expect(isDigestDue(s(), new Date('2026-04-05T11:40:00Z'))).toBe(true); // 23:40 NZST
});

test('only once per local day', () => {
  const now = new Date('2026-04-05T09:30:00Z');
  expect(isDigestDue(s({ last_digest_at: '2026-04-05T09:05:00Z' }), now)).toBe(false);
  expect(isDigestDue(s({ last_digest_at: '2026-04-04T08:10:00Z' }), now)).toBe(true); // 21:10 the day before (NZDT)
});

test('disabled is never due', () => {
  expect(isDigestDue(s({ email_enabled: false }), new Date('2026-04-05T09:30:00Z'))).toBe(false);
});

test('an invalid stored time zone falls back to UTC instead of crashing', () => {
  expect(isDigestDue(s({ timezone: 'Not/AZone' }), new Date('2026-04-05T21:10:00Z'))).toBe(true);
});

const series = (id: string, title = id) => ({ id, title }) as Series;
const ch = (series_id: string, label: string, discovered_at: string, over: Partial<Chapter> = {}) =>
  ({ id: label, series_id, label, path: `/${label}`, position: 0, discovered_at, is_backfill: false, removed: false, ...over }) as Chapter;

test('digest excludes backfill, removed, and chapters older than the follow or last digest', () => {
  const follows = [{ series: series('a'), created_at: '2026-04-01T00:00:00Z' }, { series: series('b'), created_at: '2026-04-04T12:00:00Z' }];
  const chapters = [
    ch('a', 'a-new', '2026-04-05T01:00:00Z'),
    ch('a', 'a-old', '2026-04-03T00:00:00Z'),
    ch('a', 'a-back', '2026-04-05T01:00:00Z', { is_backfill: true }),
    ch('a', 'a-gone', '2026-04-05T01:00:00Z', { removed: true }),
    ch('b', 'b-before-follow', '2026-04-04T11:00:00Z'),
  ];
  const items = digestItems(follows, chapters, '2026-04-04T00:00:00Z');
  expect(items.map((i) => [i.series.id, i.newChapters.map((c) => c.label)])).toEqual([['a', ['a-new']]]);
});

test('nothing new gives an empty digest', () => {
  expect(digestItems([{ series: series('a'), created_at: '2026-04-01T00:00:00Z' }], [], '2026-04-04T00:00:00Z')).toEqual([]);
});

test('rendered email escapes titles from source sites and links to the chapter and unsubscribe', () => {
  const items = [{ series: { ...series('a', '<script>x</script>'), site_id: 'asura' } as Series, newChapters: [ch('a', 'Chapter 5', 'x', { path: '/c/5' })] }];
  const { html, text, subject } = renderDigest(items, { 'asura': 'https://asurascans.com' }, 'https://app.test/unsubscribe?token=t');
  expect(html).not.toContain('<script>');
  expect(html).toContain('&lt;script&gt;');
  expect(html).toContain('href="https://asurascans.com/c/5"');
  expect(html).toContain('https://app.test/unsubscribe?token=t');
  expect(text).toContain('https://asurascans.com/c/5');
  expect(subject).toBe('1 new chapter in 1 series');
});

test('weekly digest only sends on chosen local weekday', () => {
  // 2026-04-05T21:10:00Z is Sunday (0) in UTC
  expect(isDigestDue(s({ timezone: 'UTC', digest_frequency: 'weekly', digest_day: 0 }), new Date('2026-04-05T21:10:00Z'))).toBe(true);
  expect(isDigestDue(s({ timezone: 'UTC', digest_frequency: 'weekly', digest_day: 1 }), new Date('2026-04-05T21:10:00Z'))).toBe(false);
});

test('digest skips muted and non-reading series', () => {
  const follows = [
    { series: series('a'), created_at: '2026-04-01T00:00:00Z', status: 'reading', muted: false },
    { series: series('b'), created_at: '2026-04-01T00:00:00Z', status: 'reading', muted: true },
    { series: series('c'), created_at: '2026-04-01T00:00:00Z', status: 'on_hold', muted: false },
  ];
  const chapters = [
    ch('a', 'a1', '2026-04-05T01:00:00Z'),
    ch('b', 'b1', '2026-04-05T01:00:00Z'),
    ch('c', 'c1', '2026-04-05T01:00:00Z'),
  ];
  expect(digestItems(follows, chapters, '2026-04-04T00:00:00Z').map((i) => i.series.id)).toEqual(['a']);
});

test('renderWebhookText formats concise markdown with links', () => {
  const items = [{ series: { ...series('a', 'Solo'), site_id: 'asura' } as Series, newChapters: [ch('a', 'Chapter 5', 'x', { path: '/c/5' })] }];
  const msg = renderWebhookText(items, { asura: 'https://asurascans.com' });
  expect(msg).toContain('**1 new chapter in 1 series**');
  expect(msg).toContain('https://asurascans.com/c/5');
});

test('a run delayed past midnight still sends the missed daily digest, once', () => {
  const u = s({ timezone: 'UTC', last_digest_at: '2026-04-04T21:10:00Z' });
  expect(isDigestDue(u, new Date('2026-04-05T20:50:00Z'))).toBe(false);
  expect(isDigestDue(u, new Date('2026-04-06T03:00:00Z'))).toBe(true);
  expect(isDigestDue({ ...u, last_digest_at: '2026-04-06T03:00:00Z' }, new Date('2026-04-06T12:00:00Z'))).toBe(false);
  expect(isDigestDue({ ...u, last_digest_at: '2026-04-06T03:00:00Z' }, new Date('2026-04-06T21:00:00Z'))).toBe(true);
});

test('a weekly digest missed on its day goes out on the next run, not a week later', () => {
  const u = s({ timezone: 'UTC', digest_frequency: 'weekly', digest_day: 0, last_digest_at: '2026-03-29T21:10:00Z' });
  expect(isDigestDue(u, new Date('2026-04-05T20:50:00Z'))).toBe(false); // Sunday, before the hour
  expect(isDigestDue(u, new Date('2026-04-06T05:00:00Z'))).toBe(true); // Monday
  expect(isDigestDue({ ...u, last_digest_at: '2026-04-06T05:00:00Z' }, new Date('2026-04-11T23:00:00Z'))).toBe(false);
});

test('webhookBody uses the field each service reads', () => {
  expect(JSON.parse(webhookBody('https://discord.com/api/webhooks/1/a', '**A & B**'))).toEqual({ content: '**A & B**' });
  expect(JSON.parse(webhookBody('https://hooks.slack.com/services/T/B/x', '**A & <B>**'))).toEqual({ text: '*A &amp; &lt;B&gt;*' });
});

test('instant is due on every run, unless emails are off', () => {
  const u = { digest_frequency: 'instant' as const, last_digest_at: '2026-04-05T09:29:00Z' };
  expect(isDigestDue(s(u), new Date('2026-04-05T09:30:00Z'))).toBe(true);
  expect(isDigestDue(s({ ...u, email_enabled: false }), new Date('2026-04-05T09:30:00Z'))).toBe(false);
});
