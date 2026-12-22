import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { SeriesView, type ChapterRow } from '@/components/views/SeriesView';
import { getUser } from '@/lib/auth';
import type { DashboardRow } from '@/lib/dashboard';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Shared by the page and its title, so the row is read once.
const loadFollow = cache(async (id: string) => {
  const auth = await getUser();
  if (!auth || !UUID.test(id)) return null;
  const { data, error } = await auth.supabase.from('dashboard').select('*').eq('series_id', id).maybeSingle<DashboardRow>();
  if (error) {
    console.error('series load error:', error);
    throw new Error('series load failed');
  }
  return data;
});

export async function generateMetadata({ params }: PageProps<'/series/[id]'>): Promise<Metadata> {
  const follow = await loadFollow((await params).id).catch(() => null); // the page itself reports the error
  return { title: follow?.title ?? 'Series' };
}

export default async function SeriesPage({ params }: PageProps<'/series/[id]'>) {
  const { id } = await params;
  const auth = await getUser();
  if (!auth) redirect('/login');
  const follow = await loadFollow(id);
  if (!follow) notFound();

  const chapters: ChapterRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await auth.supabase.from('chapters').select('id, label, path, position, published_at')
      .eq('series_id', id).eq('removed', false).order('position', { ascending: false }).range(from, from + 999);
    if (error) {
      console.error('chapters load error:', error);
      throw new Error('chapters load failed');
    }
    chapters.push(...data);
    if (data.length < 1000) break;
  }
  return <SeriesView follow={follow} chapters={chapters} />;
}
