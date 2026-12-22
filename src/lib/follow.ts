import type { Adapter } from './adapters';
import type { PoliteFetch } from './adapters/http';
import { runCheck } from './check';
import { applyResult, type CheckerDb, type SeriesRow } from './checker';
import type { Series, Site } from './types';

export const FOLLOW_CAP = 100;

export class FollowCapError extends Error {
  constructor() { super('follow_cap_reached'); }
}

export interface FollowDb {
  checker: CheckerDb;
  getSite(id: string): Promise<Site | null>;
  findSeries(siteId: string, slug: string): Promise<SeriesRow | null>;
  countFollows(userId: string): Promise<number>;
  isFollowing(userId: string, seriesId: string): Promise<boolean>;
  createSeries(row: Pick<Series, 'site_id' | 'slug' | 'title' | 'cover_url' | 'type'>): Promise<SeriesRow>;
  /** Throws FollowCapError when the DB cap trigger fires. Following twice is a no-op. */
  insertFollow(userId: string, seriesId: string, lastReadPosition: number | null): Promise<void>;
}

export type FollowInput = { siteId: string; slug: string; type: 'manhwa' | 'novel'; startAt?: 'latest' | 'beginning'; /** From a backup; wins over startAt. */ lastRead?: number | null };
export type FollowOutcome = { ok: true; seriesId: string } | { ok: false; status: 400 | 409 | 502; error: string };

// A series nobody follows is not checked; re-check one this stale before following so its
// back catalog is stored as already-known instead of landing in the new follower's digest.
const STALE_MS = 3 * 3600_000;

export async function followSeries(
  db: FollowDb,
  userId: string,
  input: FollowInput,
  deps: { adapters: Record<string, Adapter>; http: PoliteFetch; now?: Date },
): Promise<FollowOutcome> {
  const now = deps.now ?? new Date();
  const site = await db.getSite(input.siteId);
  const adapter = deps.adapters[input.siteId];
  if (!site?.enabled || !adapter) return { ok: false, status: 400, error: 'unknown_site' };

  let series = await db.findSeries(site.id, input.slug);
  // Check the follow cap before fetching or writing the shared catalog so a capped user
  // cannot trigger outbound requests or populate unfollowed series/chapter rows.
  // Already following needs no insert, which the cap trigger would refuse at exactly 100.
  if (series && (await db.isFollowing(userId, series.id))) return { ok: true, seriesId: series.id };
  if ((await db.countFollows(userId)) >= FOLLOW_CAP) {
    return { ok: false, status: 409, error: 'follow_cap_reached' };
  }

  const stale = !series?.last_checked_at || now.getTime() - Date.parse(series.last_checked_at) > STALE_MS;
  if (!series || stale) {
    const result = await runCheck(adapter, site.base_url, input.slug, deps.http);
    if (!series) {
      if (result.kind !== 'ok') return { ok: false, status: 502, error: 'source_unavailable' };
      series = await db.createSeries({ site_id: site.id, slug: input.slug, title: result.title, cover_url: result.coverUrl, type: result.type ?? input.type });
    }
    await applyResult(db.checker, series, result, 'web', now);
  }

  let last: number | null = null;
  if (input.lastRead !== undefined ? input.lastRead !== null : input.startAt !== 'beginning') {
    const live = (await db.checker.existingChapters(series.id)).filter((c) => !c.removed);
    last = live.length ? Math.max(...live.map((c) => c.position)) : null;
    if (last !== null && typeof input.lastRead === 'number') last = Math.min(last, input.lastRead);
  }
  try {
    await db.insertFollow(userId, series.id, last);
  } catch (err) {
    if (err instanceof FollowCapError) return { ok: false, status: 409, error: 'follow_cap_reached' };
    throw err;
  }
  return { ok: true, seriesId: series.id };
}
