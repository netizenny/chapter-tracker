import { adapters } from '@/lib/adapters';
import { createPoliteFetch } from '@/lib/adapters/http';
import { getUser, unauthorized } from '@/lib/auth';
import { followSeries, type FollowInput } from '@/lib/follow';
import { supabaseFollowDb } from '@/lib/follow-db';
import { createAdminClient } from '@/lib/supabase/admin';

const http = createPoliteFetch({ minGapMs: 300 });

function parseInput(b: unknown): FollowInput | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Record<string, unknown>;
  if (typeof x.siteId !== 'string' || typeof x.slug !== 'string' || !/^[\w-]{1,200}$/.test(x.slug)) return null;
  if (x.type !== 'manhwa' && x.type !== 'novel') return null;
  if (x.startAt !== undefined && x.startAt !== 'latest' && x.startAt !== 'beginning') return null;
  return { siteId: x.siteId, slug: x.slug, type: x.type, startAt: x.startAt as FollowInput['startAt'] };
}

export async function POST(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const input = parseInput(await req.json().catch(() => null));
  if (!input) return Response.json({ error: 'bad request' }, { status: 400 });
  const out = await followSeries(supabaseFollowDb(auth.supabase, createAdminClient()), auth.user.id, input, { adapters, http });
  return out.ok ? Response.json(out) : Response.json({ error: out.error }, { status: out.status });
}

export async function DELETE(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const body = await req.json().catch(() => null);
  if (typeof body?.seriesId !== 'string') return Response.json({ error: 'bad request' }, { status: 400 });
  const { error } = await auth.supabase.from('follows').delete().eq('user_id', auth.user.id).eq('series_id', body.seriesId);
  return error ? Response.json({ error: error.message }, { status: 500 }) : new Response(null, { status: 204 });
}
