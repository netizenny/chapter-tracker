import { timingSafeEqual } from 'node:crypto';
import type { CheckResult } from '@/lib/check';
import { applyResult, selectSeriesToCheck } from '@/lib/checker';
import { getCheckerDb } from '@/lib/checker-db';
import { isSafePublicHttpsUrl } from '@/lib/url';

// PC fallback checker: the owner's PC lists Cloudflare-blocked series here and posts what it fetched.
// It holds only PC_CHECKER_TOKEN, never the database service key.

function authorized(req: Request): boolean {
  const expected = process.env.PC_CHECKER_TOKEN;
  if (!expected || expected.length < 32) return false;
  const given = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const str = (v: unknown) => typeof v === 'string';
const strOrNull = (v: unknown) => v === null || typeof v === 'string';

function parseResult(r: unknown): CheckResult | null {
  if (!r || typeof r !== 'object') return null;
  const x = r as Record<string, unknown>;
  if (x.kind === 'blocked') return { kind: 'blocked' };
  if (x.kind === 'error' && str(x.message)) return { kind: 'error', message: x.message as string };
  if (x.kind !== 'ok' || !str(x.title) || !strOrNull(x.coverUrl) || !Array.isArray(x.chapters) || x.chapters.length > 5000) return null;
  if (x.coverUrl !== null && !isSafePublicHttpsUrl(x.coverUrl as string)) return null;
  const chaptersOk = x.chapters.every((c) => c && str(c.sourceChapterId) && str(c.label) && str(c.path) && c.path.startsWith('/') && !c.path.startsWith('//') && strOrNull(c.publishedAt));
  return chaptersOk ? (x as CheckResult) : null;
}

export async function GET(req: Request) {
  if (!authorized(req)) return new Response('unauthorized', { status: 401 });
  const list = await selectSeriesToCheck(getCheckerDb(), 'pc');
  return Response.json({ series: list.map(({ id, site_id, slug, base_url }) => ({ id, site_id, slug, base_url })) });
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response('unauthorized', { status: 401 });
  const body = await req.json().catch(() => null);
  const result = parseResult(body?.result);
  if (!body || !str(body.seriesId) || !result) return new Response('bad request', { status: 400 });
  const db = getCheckerDb();
  const series = await db.getSeries(body.seriesId);
  if (!series) return new Response('not found', { status: 404 });
  if (!series.blocked_in_cloud) return new Response('series not blocked in cloud', { status: 409 });
  await applyResult(db, series, result, 'pc');
  return new Response(null, { status: 204 });
}
