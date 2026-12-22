import { adapters } from '@/lib/adapters';
import { webHttp as http } from '@/lib/adapters/http';
import { getUser, unauthorized } from '@/lib/auth';
import { followSeries } from '@/lib/follow';
import { supabaseFollowDb } from '@/lib/follow-db';
import { createRateLimiter } from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';

const importLimiter = createRateLimiter({ limit: 5, windowMs: 24 * 3600_000 });
const VALID_STATUS = new Set(['reading', 'on_hold', 'completed', 'dropped']);

export async function POST(req: Request) {
  const auth = await getUser();
  if (!auth) return unauthorized();
  const limit = importLimiter.check(auth.user.id);
  if (!limit.ok) {
    return Response.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
  }

  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.follows) || body.follows.length > 100) {
    return Response.json({ error: 'invalid backup file (expected follows array up to 100 items)' }, { status: 400 });
  }

  const db = supabaseFollowDb(auth.supabase, createAdminClient());
  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const item of body.follows) {
    if (!item || typeof item !== 'object') { skipped++; continue; }
    const x = item as Record<string, unknown>;
    const siteId = typeof x.site_id === 'string' ? x.site_id : '';
    const slug = typeof x.slug === 'string' ? x.slug : '';
    const type = x.type === 'novel' ? 'novel' : x.type === 'manhwa' ? 'manhwa' : null;
    if (!siteId || !/^[\w-]{1,200}$/.test(slug) || !type) { skipped++; continue; }

    // Older backups have no position; those series start caught up. -1 means "nothing read", like null.
    const pos = x.last_read_position;
    const lastRead = pos === null || pos === -1 ? null : Number.isInteger(pos) && (pos as number) >= 0 ? (pos as number) : undefined;
    const out = await followSeries(db, auth.user.id, { siteId, slug, type, startAt: 'latest', lastRead }, { adapters, http });
    if (!out.ok) {
      if (out.error === 'follow_cap_reached') {
        errors.push('Follow cap (100) reached; remaining entries skipped.');
        break;
      }
      errors.push(`${siteId}/${slug}: ${out.error}`);
      continue;
    }

    const patch: { status?: string; muted?: boolean; notes?: string } = {};
    if (typeof x.status === 'string' && VALID_STATUS.has(x.status)) patch.status = x.status;
    if (typeof x.muted === 'boolean') patch.muted = x.muted;
    if (typeof x.notes === 'string' && x.notes.length <= 500) patch.notes = x.notes;
    if (Object.keys(patch).length) {
      await auth.supabase.from('follows').update(patch).eq('user_id', auth.user.id).eq('series_id', out.seriesId);
    }
    imported++;
  }

  return Response.json({ imported, skipped, errors });
}
