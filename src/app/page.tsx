import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SeriesCard } from '@/components/SeriesCard';
import { getUser } from '@/lib/auth';
import { groupDashboard, type DashboardRow } from '@/lib/dashboard';

const TABS = [['all', 'All'], ['manhwa', 'Manhwa'], ['novel', 'Novel']] as const;

export default async function Dashboard({ searchParams }: PageProps<'/'>) {
  const auth = await getUser();
  if (!auth) redirect('/login');
  const type = (await searchParams).type;
  let q = auth.supabase.from('dashboard').select('*');
  if (type === 'manhwa' || type === 'novel') q = q.eq('type', type);
  const { data, error } = await q;
  if (error) return <p className="error">Could not load your list: {error.message}</p>;
  const { fresh, caughtUp } = groupDashboard(data as DashboardRow[]);
  const now = new Date();
  const current = type === 'manhwa' || type === 'novel' ? type : 'all';

  return (
    <>
      <nav className="tabs" aria-label="Filter by type">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === 'all' ? '/' : `/?type=${key}`} aria-current={current === key ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      {fresh.length + caughtUp.length === 0 && (
        <p className="muted">Nothing followed yet. <Link href="/search">Add a series</Link>.</p>
      )}
      {fresh.length > 0 && (
        <section>
          <h1>New for you</h1>
          <div className="grid">{fresh.map((r) => <SeriesCard key={r.series_id} row={r} now={now} />)}</div>
        </section>
      )}
      {caughtUp.length > 0 && (
        <details>
          <summary>Caught up ({caughtUp.length})</summary>
          <div className="grid">{caughtUp.map((r) => <SeriesCard key={r.series_id} row={r} now={now} />)}</div>
        </details>
      )}
    </>
  );
}
