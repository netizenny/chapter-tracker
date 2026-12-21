import Link from 'next/link';
import { LibraryBrowser } from '@/components/LibraryBrowser';
import { groupDashboard, type DashboardRow } from '@/lib/dashboard';

const TYPES = [['all', 'All'], ['manhwa', 'Manhwa'], ['novel', 'Novels']] as const;
type Type = (typeof TYPES)[number][0];

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function LibraryView({ rows, current, now }: { rows: DashboardRow[]; current: Type; now: Date }) {
  const shown = current === 'all' ? rows : rows.filter((r) => r.type === current);
  const { fresh } = groupDashboard(shown);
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
          <p>Nothing followed yet. Search by title or paste a link from Asura Scans, Chikari, or MangaDex.</p>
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
          <LibraryBrowser rows={shown} current={current} nowIso={now.toISOString()} />
        </>
      )}
    </>
  );
}
