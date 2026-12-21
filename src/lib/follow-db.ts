import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseCheckerDb } from './checker-db';
import type { SeriesRow } from './checker';
import { FollowCapError, type FollowDb } from './follow';

// Series/chapter writes need the service role (users cannot write the shared catalog);
// the follow itself goes through the user's client so RLS and the cap trigger apply.
export function supabaseFollowDb(user: SupabaseClient, admin: SupabaseClient): FollowDb {
  const checker = supabaseCheckerDb(admin);
  return {
    checker,
    async getSite(id) {
      const { data, error } = await user.from('sites').select('*').eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async findSeries(siteId, slug) {
      const { data, error } = await admin.from('series_to_check').select('*').eq('site_id', siteId).eq('slug', slug).maybeSingle();
      if (error) throw new Error(error.message);
      return data as SeriesRow | null;
    },
    async countFollows(userId) {
      const { count, error } = await user.from('follows').select('*', { count: 'exact', head: true }).eq('user_id', userId);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
    async isFollowing(userId, seriesId) {
      const { data, error } = await user.from('follows').select('series_id').eq('user_id', userId).eq('series_id', seriesId).maybeSingle();
      if (error) throw new Error(error.message);
      return Boolean(data);
    },
    async createSeries(row) {
      // upsert: two users following the same new series at once must not collide on (site_id, slug)
      const { data, error } = await admin.from('series').upsert(row, { onConflict: 'site_id,slug' }).select('id').single();
      if (error) throw new Error(error.message);
      return (await checker.getSeries(data.id))!;
    },
    async insertFollow(userId, seriesId, lastReadPosition) {
      const { error } = await user
        .from('follows')
        .upsert({ user_id: userId, series_id: seriesId, last_read_position: lastReadPosition }, { onConflict: 'user_id,series_id', ignoreDuplicates: true });
      if (error?.message.includes('follow_cap_reached')) throw new FollowCapError();
      if (error) throw new Error(error.message);
    },
  };
}
