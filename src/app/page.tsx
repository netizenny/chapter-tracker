import { redirect } from 'next/navigation';
import { LibraryView } from '@/components/views/LibraryView';
import { getUser } from '@/lib/auth';
import type { DashboardRow } from '@/lib/dashboard';

export default async function Dashboard({ searchParams }: PageProps<'/'>) {
  const auth = await getUser();
  if (!auth) redirect('/login');
  const type = (await searchParams).type;
  // All rows, filtered in the view, so the per-type counts always match the lists.
  const { data, error } = await auth.supabase.from('dashboard').select('*');
  if (error) {
    console.error('dashboard load error:', error);
    return <p className="error">Could not load your list. Try refreshing the page.</p>;
  }
  const current = type === 'manhwa' || type === 'novel' ? type : 'all';
  return <LibraryView rows={data as DashboardRow[]} current={current} now={new Date()} />;
}
