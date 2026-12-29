import { adapters } from '@/lib/adapters';
import { webHttp as http } from '@/lib/adapters/http';
import { SERIES_SLUG } from '@/lib/adapters/parse-url';
import { getUser, unauthorized } from '@/lib/auth';
import { followSeries, type FollowInput } from '@/lib/follow';
import { supabaseFollowDb } from '@/lib/follow-db';
import { createRateLimiter } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';

const followLimiter = createRateLimiter({ limit: 15, windowMs: 60_000 });
// Each follow can add a whole series to the shared catalog, so cap follow/unfollow churn too.
const dailyFollowLimiter = createRateLimiter({ limit: 200, windowMs: 24 * 3600_000 });

function parseInput(b: unknown): FollowInput | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Record<string, unknown>;
  if (typeof x.siteId !== 'string' || typeof x.slug !== 'string' || !SERIES_SLUG.test(x.slug)) return null;
  if (x.type !== 'manhwa' && x.type !== 'novel') return null;
  if (x.startAt !== undefined && x.startAt !== 'latest' && x.startAt !== 'beginning') return null;
  return { siteId: x.siteId, slug: x.slug, type: x.type, startAt: x.startAt as FollowInput['startAt'] };
}

export async function POST(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const burst = followLimiter.check(auth.user.id);
  const limit = burst.ok ? dailyFollowLimiter.check(auth.user.id) : burst;
  if (!limit.ok) {
    return Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
  }
  const input = parseInput(await req.json().catch(() => null));
  if (!input) return Response.json({ error: 'bad request' }, { status: 400 });
  const out = await followSeries(supabaseFollowDb(auth.supabase, createAdminClient()), auth.user.id, input, { adapters, http });
  return out.ok ? Response.json(out) : Response.json({ error: out.error }, { status: out.status });
}

export async function PATCH(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || typeof body.seriesId !== 'string') {
    return Response.json({ error: 'bad request' }, { status: 400 });
  }
  const patch: { status?: string; muted?: boolean; notes?: string } = {};
  if (body.status !== undefined) {
    if (!['reading', 'on_hold', 'completed', 'dropped'].includes(body.status)) {
      return Response.json({ error: 'invalid status' }, { status: 400 });
    }
    patch.status = body.status;
  }
  if (body.muted !== undefined) {
    if (typeof body.muted !== 'boolean') return Response.json({ error: 'invalid muted' }, { status: 400 });
    patch.muted = body.muted;
  }
  if (body.notes !== undefined) {
    if (typeof body.notes !== 'string' || body.notes.length > 500) {
      return Response.json({ error: 'notes must be at most 500 characters' }, { status: 400 });
    }
    patch.notes = body.notes;
  }
  if (!Object.keys(patch).length) return Response.json({ error: 'nothing to update' }, { status: 400 });

  const { error } = await auth.supabase.from('follows').update(patch).eq('user_id', auth.user.id).eq('series_id', body.seriesId);
  if (error) {
    console.error('update follow error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}

export async function DELETE(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const body = await req.json().catch(() => null);
  if (typeof body?.seriesId !== 'string') return Response.json({ error: 'bad request' }, { status: 400 });
  const { error } = await auth.supabase.from('follows').delete().eq('user_id', auth.user.id).eq('series_id', body.seriesId);
  if (error) {
    console.error('unfollow error:', error);
    return Response.json({ error: 'internal error' }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}
