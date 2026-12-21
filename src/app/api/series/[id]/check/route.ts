import { adapters } from '@/lib/adapters';
import { createPoliteFetch } from '@/lib/adapters/http';
import { getUser, unauthorized } from '@/lib/auth';
import { runCheck } from '@/lib/check';
import { applyResult } from '@/lib/checker';
import { getCheckerDb } from '@/lib/checker-db';
import { createRateLimiter } from '@/lib/rate-limit';

const http = createPoliteFetch({ minGapMs: 300 });
const checkLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });
const COOLDOWN_MS = 10 * 60_000;

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const limit = checkLimiter.check(auth.user.id);
  if (!limit.ok) {
    return Response.json({ error: 'rate_limited', retryAfterSec: limit.retryAfterSec }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
  }

  const { id } = await params;
  const { data: follow } = await auth.supabase.from('follows').select('series_id').eq('user_id', auth.user.id).eq('series_id', id).maybeSingle();
  if (!follow) return Response.json({ error: 'not following' }, { status: 404 });

  const db = getCheckerDb();
  const series = await db.getSeries(id);
  if (!series) return Response.json({ error: 'not found' }, { status: 404 });

  if (series.last_checked_at) {
    const elapsed = Date.now() - Date.parse(series.last_checked_at);
    if (elapsed < COOLDOWN_MS) {
      const retryAfterSec = Math.max(1, Math.ceil((COOLDOWN_MS - elapsed) / 1000));
      return Response.json({ error: 'cooldown', retryAfterSec }, { status: 429, headers: { 'Retry-After': String(retryAfterSec) } });
    }
  }

  const adapter = adapters[series.site_id];
  if (!adapter || !series.site_enabled) {
    return Response.json({ error: 'site_unavailable' }, { status: 400 });
  }

  const result = await runCheck(adapter, series.base_url, series.slug, http);
  await applyResult(db, series, result, 'cloud');
  return Response.json({ ok: true, kind: result.kind });
}
