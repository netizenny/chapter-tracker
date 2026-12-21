'use client';
import { useMemo, useState } from 'react';
import { SeriesCard, ShelfItem, siteName } from '@/components/SeriesCard';
import { groupDashboard, type DashboardRow } from '@/lib/dashboard';

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function LibraryBrowser({ rows, current, nowIso }: { rows: DashboardRow[]; current: 'all' | 'manhwa' | 'novel'; nowIso: string }) {
  const [query, setQuery] = useState('');
  const [site, setSite] = useState('all');
  const [sort, setSort] = useState<'latest' | 'unread' | 'title'>('latest');
  const now = useMemo(() => new Date(nowIso), [nowIso]);

  const availableSites = useMemo(() => [...new Set(rows.map((r) => r.site_id))].sort(), [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (site !== 'all' && r.site_id !== site) return false;
      if (q && !r.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, site]);

  const { fresh, caughtUp, paused } = useMemo(() => {
    const g = groupDashboard(filtered);
    if (sort === 'unread') {
      g.fresh.sort((a, b) => b.unread - a.unread || a.title.localeCompare(b.title));
    } else if (sort === 'title') {
      g.fresh.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
    }
    return g;
  }, [filtered, sort]);

  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          aria-label="Filter library by title"
          placeholder="Filter by title…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {availableSites.length > 1 && (
          <select aria-label="Filter by site" value={site} onChange={(e) => setSite(e.target.value)}>
            <option value="all">All sites</option>
            {availableSites.map((id) => <option key={id} value={id}>{siteName(id)}</option>)}
          </select>
        )}
        <select aria-label="Sort unread series" value={sort} onChange={(e) => setSort(e.target.value as 'latest' | 'unread' | 'title')}>
          <option value="latest">Latest update</option>
          <option value="unread">Most unread</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>

      <section>
        <div className="section-head"><h2>New chapters</h2><span className="count num">{plural(fresh.length, 'series', 'series')}</span></div>
        {fresh.length === 0
          ? <div className="panel empty"><p>{query || site !== 'all' ? 'No matching unread series.' : `No new chapters${current === 'all' ? '' : ` in ${current === 'novel' ? 'novels' : 'manhwa'}`}. The checker looks every 2 hours.`}</p></div>
          : <ul className="panel list">{fresh.map((r) => <li key={r.series_id}><SeriesCard row={r} now={now} /></li>)}</ul>}
      </section>

      {caughtUp.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Caught up</h2><span className="count num">{plural(caughtUp.length, 'series', 'series')}</span></div>
          <div className="shelf">{caughtUp.map((r) => <ShelfItem key={r.series_id} row={r} now={now} />)}</div>
        </section>
      )}

      {paused.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Paused &amp; finished</h2><span className="count num">{plural(paused.length, 'series', 'series')}</span></div>
          <div className="shelf">{paused.map((r) => <ShelfItem key={r.series_id} row={r} now={now} />)}</div>
        </section>
      )}
    </>
  );
}
