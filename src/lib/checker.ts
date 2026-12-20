import type { Adapter } from './adapters';
import type { PoliteFetch } from './adapters/http';
import { planChapterWrites, runCheck, type ChapterUpsert, type CheckResult } from './check';
import type { Chapter, Series } from './types';

export type Mode = 'cloud' | 'pc';
export type SeriesRow = Series & { base_url: string; site_enabled: boolean; follower_count: number };

// Storage port: implemented over Supabase in checker-db.ts and in memory in tests.
export interface CheckerDb {
  allSeries(): Promise<SeriesRow[]>;
  getSeries(id: string): Promise<SeriesRow | null>;
  existingChapters(seriesId: string): Promise<Pick<Chapter, 'source_chapter_id' | 'position' | 'removed' | 'is_backfill'>[]>;
  upsertChapters(seriesId: string, rows: ChapterUpsert[]): Promise<void>;
  markRemoved(seriesId: string, sourceChapterIds: string[]): Promise<void>;
  updateSeries(seriesId: string, patch: Partial<Series>): Promise<void>;
}

const BLOCK_LIMIT = 3;

// Cloud retries blocked series on the first run of each UTC day so a site that drops Cloudflare comes back.
const isDailyRetry = (now: Date) => now.getUTCHours() < 2;

export async function selectSeriesToCheck(db: CheckerDb, mode: Mode, now = new Date()): Promise<SeriesRow[]> {
  return (await db.allSeries()).filter(
    (s) => s.site_enabled && s.follower_count > 0 && (mode === 'pc' ? s.blocked_in_cloud : !s.blocked_in_cloud || isDailyRetry(now)),
  );
}

export async function applyResult(db: CheckerDb, series: Series, result: CheckResult, mode: Mode, now = new Date()) {
  const at = now.toISOString();
  if (result.kind === 'blocked') {
    await db.updateSeries(series.id, { last_checked_at: at, ...(mode === 'cloud' ? { blocked_in_cloud: true } : { last_error: 'blocked on PC too' }) });
    return;
  }
  if (result.kind === 'error') {
    await db.updateSeries(series.id, { last_checked_at: at, last_error: result.message.slice(0, 500) });
    return;
  }
  const existing = await db.existingChapters(series.id);
  if (result.chapters.length === 0 && existing.some((c) => !c.removed)) {
    await db.updateSeries(series.id, { last_checked_at: at, last_error: 'source returned an empty chapter list' });
    return;
  }
  const plan = planChapterWrites(existing, result.chapters);
  // If most known chapters vanish and as many new ones appear in one run, the site re-keyed its
  // chapters; writing that would mark the whole list unread and email it. Stop and surface it instead.
  const live = existing.filter((c) => !c.removed).length;
  if (live >= 10 && plan.removedIds.length > live / 2 && plan.newCount > live / 2) {
    await db.updateSeries(series.id, { last_checked_at: at, last_error: 'chapter ids changed on the source; check the adapter' });
    return;
  }
  await db.upsertChapters(series.id, plan.upserts);
  if (plan.removedIds.length) await db.markRemoved(series.id, plan.removedIds);
  await db.updateSeries(series.id, {
    title: result.title,
    cover_url: result.coverUrl,
    last_checked_at: at,
    last_success_at: at,
    last_error: null,
    ...(plan.newCount > 0 ? { last_new_chapter_at: at } : {}),
    ...(plan.removedLastKnown ? { flagged: true } : {}),
    ...(mode === 'cloud' ? { blocked_in_cloud: false } : {}),
  });
}

export type RunDeps = {
  adapters: Record<string, Adapter>;
  http: PoliteFetch;
  apply: (series: SeriesRow, result: CheckResult) => Promise<void>;
  log?: (msg: string) => void;
};

// Sites run in parallel, series within a site in order (the polite fetch spaces requests anyway).
export async function runChecker(list: SeriesRow[], deps: RunDeps) {
  const stats = { checked: 0, blocked: 0, errors: 0, skipped: 0 };
  const bySite = Map.groupBy(list, (s) => s.site_id);
  await Promise.all(
    [...bySite].map(async ([siteId, items]) => {
      const adapter = deps.adapters[siteId];
      let streak = 0;
      for (const s of items) {
        if (!adapter || streak >= BLOCK_LIMIT) { stats.skipped++; continue; }
        const result = await runCheck(adapter, s.base_url, s.slug, deps.http);
        streak = result.kind === 'blocked' ? streak + 1 : 0;
        if (result.kind === 'blocked') stats.blocked++;
        else if (result.kind === 'error') stats.errors++;
        else stats.checked++;
        try {
          await deps.apply(s, result);
        } catch (err) {
          stats.errors++;
          deps.log?.(`apply failed for ${siteId}/${s.slug}: ${err instanceof Error ? err.message : err}`);
        }
      }
      if (streak >= BLOCK_LIMIT) deps.log?.(`${siteId}: stopped after ${BLOCK_LIMIT} blocks in a row`);
    }),
  );
  return stats;
}
