import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CheckerDb, SeriesRow } from './checker';

const PAGE = 1000;

// No 'server-only' import: this module also runs in the plain-Node checker script.
export function supabaseCheckerDb(sb: SupabaseClient): CheckerDb {
  const must = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    async allSeries() {
      const out: SeriesRow[] = [];
      for (let from = 0; ; from += PAGE) {
        const page = (must(await sb.from('series_to_check').select('*').order('id').range(from, from + PAGE - 1)) ?? []) as SeriesRow[];
        out.push(...page);
        if (page.length < PAGE) return out;
      }
    },
    async getSeries(id) {
      return must(await sb.from('series_to_check').select('*').eq('id', id).maybeSingle()) as SeriesRow | null;
    },
    async existingChapters(seriesId) {
      // PostgREST caps responses (1000 rows by default); long novels have more chapters than that.
      const out: Awaited<ReturnType<CheckerDb['existingChapters']>> = [];
      for (let from = 0; ; from += PAGE) {
        const page = must(
          await sb.from('chapters').select('source_chapter_id, label, position, removed, is_backfill')
            .eq('series_id', seriesId).order('position').order('id').range(from, from + PAGE - 1),
        ) ?? [];
        out.push(...page);
        if (page.length < PAGE) return out;
      }
    },
    async upsertChapters(seriesId, rows) {
      if (!rows.length) return;
      must(await sb.from('chapters').upsert(rows.map((r) => ({ ...r, series_id: seriesId })), { onConflict: 'series_id,source_chapter_id' }));
    },
    async markRemoved(seriesId, ids) {
      must(await sb.from('chapters').update({ removed: true }).eq('series_id', seriesId).in('source_chapter_id', ids));
    },
    async updateSeries(seriesId, patch) {
      must(await sb.from('series').update(patch).eq('id', seriesId));
    },
  };
}

function serviceClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  return createClient(url, key, { auth: { persistSession: false } });
}

export const getCheckerDb = (): CheckerDb => supabaseCheckerDb(serviceClient());

/** Deletes series (and their chapters) nobody follows any more; returns how many. */
export async function purgeUnfollowedSeries(): Promise<number> {
  const { data, error } = await serviceClient().rpc('purge_unfollowed_series');
  if (error) throw new Error(error.message);
  return data as number;
}
