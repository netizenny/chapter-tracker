import Link from 'next/link';
import { SeriesCard, ShelfItem } from '@/components/SeriesCard';
import { groupDashboard, type DashboardRow } from '@/lib/dashboard';

const TYPES = [['all', 'All'], ['manhwa', 'Manhwa'], ['novel', 'Novels']] as const;
type Type = (typeof TYPES)[number][0];

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function LibraryView({ rows, current, now }: { rows: DashboardRow[]; current: Type; now: Date }) {
  const shown = current === 'all' ? rows : rows.filter((r) => r.type === current);
  const { fresh, caughtUp } = groupDashboard(shown);
  const unread = fresh.reduce((n, r) => n + r.unread, 0);
  const finding = rows.length === 0 ? 'Follow a series and its new chapters show up here.'
    : fresh.length === 0 ? `You're caught up on ${plural(shown.length, 'series', 'series')}.`
    : `${plural(unread, 'new chapter')} across ${plural(fresh.length, 'series', 'series')}.`;

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Library</h1>
          <p>{finding}</p>
        </div>
        {rows.length > 0 && <Link href="/search" className="btn">Add series</Link>}
      </div>

      {rows.length === 0 ? (
        <div className="panel empty">
          <p>Nothing followed yet. Search Asura Scans by title to add your first series.</p>
          <Link href="/search" className="btn primary">Add a series</Link>
        </div>
      ) : (
        <>
          <nav className="filters" aria-label="Filter by type">
            {TYPES.map(([key, label]) => (
              <Link key={key} href={key === 'all' ? '/' : `/?type=${key}`} aria-current={current === key ? 'page' : undefined}>
                <span>{label}</span>
                <span className="num">{key === 'all' ? rows.length : rows.filter((r) => r.type === key).length}</span>
              </Link>
            ))}
          </nav>

          <section>
            <div className="section-head"><h2>New chapters</h2><span className="count num">{plural(fresh.length, 'series', 'series')}</span></div>
            {fresh.length === 0
              ? <div className="panel empty"><p>No new chapters{current === 'all' ? '' : ` in ${current === 'novel' ? 'novels' : 'manhwa'}`}. The checker looks every 2 hours.</p></div>
              : <ul className="panel list">{fresh.map((r) => <li key={r.series_id}><SeriesCard row={r} now={now} /></li>)}</ul>}
          </section>

          {caughtUp.length > 0 && (
            <section className="section">
              <div className="section-head"><h2>Caught up</h2><span className="count num">{plural(caughtUp.length, 'series', 'series')}</span></div>
              <div className="shelf">{caughtUp.map((r) => <ShelfItem key={r.series_id} row={r} now={now} />)}</div>
            </section>
          )}
        </>
      )}
    </>
  );
}
