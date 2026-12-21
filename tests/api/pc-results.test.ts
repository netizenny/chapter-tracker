import { beforeEach, expect, test, vi } from 'vitest';
import { fakeDb, seriesRow } from '../helpers/fake-db';

const db = fakeDb();
vi.mock('@/lib/checker-db', () => ({ getCheckerDb: () => db }));
const { GET, POST } = await import('@/app/api/pc-results/route');

const TOKEN = 'x'.repeat(32);
beforeEach(() => { process.env.PC_CHECKER_TOKEN = TOKEN; db.series.length = 0; db.chapters.length = 0; });
const req = (method: string, body?: unknown, token = TOKEN) =>
  new Request('http://app.test/api/pc-results', { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });

test('missing or wrong token is 401', async () => {
  expect((await POST(req('POST', {}, ''))).status).toBe(401);
  expect((await POST(req('POST', {}, 'y'.repeat(32)))).status).toBe(401);
  expect((await GET(req('GET', undefined, 'nope'))).status).toBe(401);
});

test('unset server token rejects everything', async () => {
  delete process.env.PC_CHECKER_TOKEN;
  expect((await GET(req('GET', undefined, ''))).status).toBe(401);
});

test('GET lists only blocked followed series', async () => {
  const b = seriesRow({ blocked_in_cloud: true });
  db.series.push(seriesRow(), b);
  const res = await GET(req('GET'));
  expect(res.status).toBe(200);
  expect((await res.json()).series.map((s: { id: string }) => s.id)).toEqual([b.id]);
});

test('POST with valid token applies the result and returns 204', async () => {
  const s = seriesRow({ blocked_in_cloud: true });
  db.series.push(s);
  const res = await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', title: 'T', coverUrl: null, chapters: [{ sourceChapterId: 'a', label: 'A', path: '/a', publishedAt: null }] } }));
  expect(res.status).toBe(204);
  expect(db.chapters).toHaveLength(1);
  expect(db.series[0].blocked_in_cloud).toBe(true);
});

test('POST with a malformed body is 400', async () => {
  const s = seriesRow({ blocked_in_cloud: true }); db.series.push(s);
  expect((await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', chapters: 'nope' } }))).status).toBe(400);
  expect((await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', title: 'T', coverUrl: null, chapters: [{ sourceChapterId: 'a', label: 'A', path: '//evil.com/x', publishedAt: null }] } }))).status).toBe(400);
  expect((await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', title: 'T', coverUrl: 'http://x.com/a.jpg', chapters: [] } }))).status).toBe(400);
  expect((await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', title: 'T', coverUrl: 'https://127.0.0.1/a.jpg', chapters: [] } }))).status).toBe(400);
  expect((await POST(req('POST', { seriesId: 'missing', result: { kind: 'blocked' } }))).status).toBe(404);
});

test('POST rejects series that are not blocked in cloud', async () => {
  const s = seriesRow({ blocked_in_cloud: false }); db.series.push(s);
  const res = await POST(req('POST', { seriesId: s.id, result: { kind: 'ok', title: 'T', coverUrl: null, chapters: [] } }));
  expect(res.status).toBe(409);
});
