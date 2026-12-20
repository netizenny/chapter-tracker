import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CheckerDb, SeriesRow } from './checker';

// No 'server-only' import: this module also runs in the plain-Node checker script.
export function supabaseCheckerDb(sb: SupabaseClient): CheckerDb {
  const must = <T>({ data, error }: { data: T; error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    async allSeries() {
      return must(await sb.from('series_to_check').select('*')) as SeriesRow[];
    },
    async getSeries(id) {
      return must(await sb.from('series_to_check').select('*').eq('id', id).maybeSingle()) as SeriesRow | null;
    },
    async existingChapters(seriesId) {
      return must(await sb.from('chapters').select('source_chapter_id, position, removed, is_backfill').eq('series_id', seriesId));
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

export function getCheckerDb(): CheckerDb {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set');
  return supabaseCheckerDb(createClient(url, key, { auth: { persistSession: false } }));
}
