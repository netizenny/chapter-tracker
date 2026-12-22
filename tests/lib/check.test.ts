import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Adapter, FetchedChapter } from '@/lib/adapters';
import { BlockedError, createPoliteFetch } from '@/lib/adapters/http';
import { planChapterWrites, runCheck } from '@/lib/check';

const f = (id: string): FetchedChapter => ({ sourceChapterId: id, label: `Ch ${id}`, path: `/c/${id}`, publishedAt: null });
const e = (id: string, position: number, removed = false, is_backfill = false) => ({ source_chapter_id: id, label: `Ch ${id}`, position, removed, is_backfill });

test('first fetch is all backfill and counts as nothing new', () => {
  const p = planChapterWrites([], [f('a'), f('b'), f('c')]);
  expect(p.upserts).toHaveLength(3);
  expect(p.upserts.every((u) => u.is_backfill)).toBe(true);
  expect(p.upserts.map((u) => u.position)).toEqual([0, 1, 2]);
  expect(p.newCount).toBe(0);
});

test('a new chapter after the first fetch is not backfill', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1)], [f('a'), f('b'), f('c')]);
  expect(p.newCount).toBe(1);
  const c = p.upserts.find((u) => u.source_chapter_id === 'c')!;
  expect(c).toMatchObject({ is_backfill: false, position: 2, removed: false });
  expect(p.upserts.find((u) => u.source_chapter_id === 'a')!.is_backfill).toBe(false);
});

test('a chapter missing from the source is marked removed and flagged', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1), e('c', 2)], [f('a'), f('c')]);
  expect(p.removedIds).toEqual(['b']);
  expect(p.upserts.map((u) => u.source_chapter_id)).toEqual(['a', 'c']);
  expect(p.upserts.find((u) => u.source_chapter_id === 'c')!.position).toBe(2);
  expect(p.removedLastKnown).toBe(true);
});

test('a source that lists only its newest chapters removes nothing', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1)], [f('b'), f('c')], true);
  expect(p).toMatchObject({ removedIds: [], removedLastKnown: false, newCount: 1 });
  expect(p.upserts.find((u) => u.source_chapter_id === 'c')!.position).toBe(2);
});

test('an older chapter that slides back into a newest-only list is not new', () => {
  const p = planChapterWrites([e('b', 0), e('c', 1)], [f('a'), f('b')], true);
  expect(p.newCount).toBe(0);
  expect(p.upserts.map((u) => u.source_chapter_id)).toEqual(['b']);
});

test('an already-removed chapter staying gone does not re-flag', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1, true)], [f('a')]);
  expect(p.removedLastKnown).toBe(false);
  expect(p.removedIds).toEqual([]);
});

test('new chapters after a removal never share a position with the removed one', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1), e('c', 2)], [f('a'), f('c'), f('d')]);
  expect(p.upserts.find((u) => u.source_chapter_id === 'd')!.position).toBe(3);
});

test('a removed chapter that comes back is restored', () => {
  const p = planChapterWrites([e('a', 0), e('b', 1, true)], [f('a'), f('b')]);
  expect(p.upserts.find((u) => u.source_chapter_id === 'b')).toMatchObject({ removed: false, position: 1 });
  expect(p.newCount).toBe(0);
});

const adapter = (fetchSeries: Adapter['fetchSeries']): Adapter => ({ siteId: 't', search: async () => [], fetchSeries });

test('runCheck maps BlockedError to blocked', async () => {
  const r = await runCheck(adapter(async () => { throw new BlockedError('u', 403); }), 'https://t.test', 's', async () => '');
  expect(r).toEqual({ kind: 'blocked' });
});

test('runCheck treats a 200 challenge page as blocked, not as an empty list', async () => {
  const challenge = readFileSync('tests/fixtures/asura/challenge.html', 'utf8');
  const http = createPoliteFetch({ minGapMs: 0, fetchImpl: async () => new Response(challenge, { status: 200 }) });
  const a = adapter(async (base, slug, h) => { await h(`${base}/${slug}`); return { title: 'x', coverUrl: null, chapters: [] }; });
  expect(await runCheck(a, 'https://t.test', 's', http)).toEqual({ kind: 'blocked' });
});

test('runCheck maps other errors to error with message', async () => {
  const r = await runCheck(adapter(async () => { throw new Error('HTTP 500 x'); }), 'https://t.test', 's', async () => '');
  expect(r).toEqual({ kind: 'error', message: 'HTTP 500 x' });
});

test('runCheck returns ok with fetched data', async () => {
  const r = await runCheck(adapter(async () => ({ title: 'T', coverUrl: null, chapters: [f('a')] })), 'https://t.test', 's', async () => '');
  expect(r).toEqual({ kind: 'ok', title: 'T', coverUrl: null, chapters: [f('a')] });
});

test('existing backfill chapters stay backfill on later checks', () => {
  const p = planChapterWrites([e('a', 0, false, true)], [f('a'), f('b')]);
  expect(p.upserts.find((u) => u.source_chapter_id === 'a')!.is_backfill).toBe(true);
  expect(p.upserts.find((u) => u.source_chapter_id === 'b')!.is_backfill).toBe(false);
});

test('chapter paths that are not site-relative are dropped', () => {
  const bad = [{ ...f('x'), path: '//evil.test/x' }, { ...f('y'), path: 'https://evil.test/y' }, f('a')];
  expect(planChapterWrites([], bad).upserts.map((u) => u.source_chapter_id)).toEqual(['a']);
});

test('a re-upload under a new id takes over the position and is not new', () => {
  const known = [{ ...e('1-A', 0), label: 'Chapter 1' }, { ...e('2-A', 1), label: 'Chapter 2' }];
  const again = { ...f('1-B'), label: 'Chapter 1' }, two = { ...f('2-A'), label: 'Chapter 2' };
  const p = planChapterWrites(known, [again, two]);
  expect(p).toMatchObject({ newCount: 0, removedIds: ['1-A'], removedLastKnown: false });
  expect(p.upserts[0]).toMatchObject({ source_chapter_id: '1-B', position: 0, is_backfill: true });

  // The first upload comes back: still nothing new and nothing lost.
  const back = planChapterWrites([{ ...known[0], removed: true }, known[1], { ...e('1-B', 0), label: 'Chapter 1' }], [{ ...f('1-A'), label: 'Chapter 1' }, two]);
  expect(back).toMatchObject({ newCount: 0, removedIds: ['1-B'], removedLastKnown: false });
});

test('a same-named chapter is still new when the label has no number or the list is newest-only', () => {
  const notice = planChapterWrites([{ ...e('a', 0), label: 'Notice' }], [{ ...f('b'), label: 'Notice' }]);
  expect(notice).toMatchObject({ newCount: 1, removedLastKnown: true });
  const partial = planChapterWrites([{ ...e('a', 0), label: 'Chapter 1' }, e('z', 1)], [f('z'), { ...f('b'), label: 'Chapter 1' }], true);
  expect(partial.newCount).toBe(1);
});
