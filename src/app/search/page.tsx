import type { Metadata } from 'next';
import { SearchView } from '@/components/views/SearchView';
import { getUser } from '@/lib/auth';

type FollowRef = { series_id: string; series: { site_id: string; slug: string } | null };

export const metadata: Metadata = { title: 'Add series' };

export default async function Search() {
  const auth = await getUser();
  const followed: Record<string, string> = {};
  if (auth) {
    const { data } = await auth.supabase.from('follows').select('series_id, series(site_id, slug)').eq('user_id', auth.user.id);
    for (const row of (data ?? []) as unknown as FollowRef[]) {
      if (row.series) followed[`${row.series.site_id}/${row.series.slug}`] = row.series_id;
    }
  }
  return <SearchView initialFollowed={followed} />;
}
