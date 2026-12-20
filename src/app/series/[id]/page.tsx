import { notFound, redirect } from 'next/navigation';
import { SeriesView, type ChapterRow } from '@/components/views/SeriesView';
import { getUser } from '@/lib/auth';
import type { DashboardRow } from '@/lib/dashboard';

export default async function SeriesPage({ params }: PageProps<'/series/[id]'>) {
  const { id } = await params;
  const auth = await getUser();
  if (!auth) redirect('/login');
  const { data: follow } = await auth.supabase.from('dashboard').select('*').eq('series_id', id).maybeSingle<DashboardRow>();
  if (!follow) notFound();

  const chapters: ChapterRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await auth.supabase.from('chapters').select('id, label, path, position, published_at')
      .eq('series_id', id).eq('removed', false).order('position', { ascending: false }).range(from, from + 999);
    chapters.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return <SeriesView follow={follow} chapters={chapters} />;
}
