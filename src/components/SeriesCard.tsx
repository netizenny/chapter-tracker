import Link from 'next/link';
import { chapterUrl } from '@/lib/adapters';
import { seriesStatus, type DashboardRow } from '@/lib/dashboard';
import { ChapterLink } from './ChapterLink';
import { CoverImage } from './CoverImage';

const SITE = { asura: 'Asura Scans', reaper: 'Reaper Scans', chikari: 'Chikari', mangadex: 'MangaDex', manta: 'Manta', royalroad: 'Royal Road', tapas: 'Tapas', vortex: 'Vortex Scans', webtoon: 'WEBTOON' } as Record<string, string>;
const STATUS_LABEL = { on_hold: 'On hold', completed: 'Completed', dropped: 'Dropped' } as Record<string, string>;
export const siteName = (id: string) => SITE[id] ?? id;
const RUN_MAX = 24;

export function ago(iso: string | null, now: Date) {
  if (!iso) return null;
  const h = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 3600_000));
  if (h < 1) return 'just now';
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function StatusPills({ row, now }: { row: DashboardRow; now: Date }) {
  const status = seriesStatus(row, now);
  return (
    <>
      {status === 'down' && <span className="pill down" title="No successful check in 24 hours">Source down</span>}
      {status === 'pc' && <span className="pill" title="The site blocks the cloud checker; your PC checks it">Checked by PC</span>}
      {row.flagged && <span className="pill flag" title="A chapter disappeared from the source">Chapter removed</span>}
      {row.muted && <span className="pill" title="Muted from daily digest emails">Muted</span>}
      {row.status && row.status !== 'reading' && <span className="pill">{STATUS_LABEL[row.status] ?? row.status}</span>}
    </>
  );
}

// One unread series: cover, title, the unread run, the count, and Continue (opens the next chapter, marks it read).
export function SeriesCard({ row, now }: { row: DashboardRow; now: Date }) {
  const ticks = Math.min(row.unread, RUN_MAX);
  return (
    <div className="item">
      <CoverImage src={row.cover_url} lazy />
      <div className="body">
        <Link href={`/series/${row.series_id}`} className="title">{row.title}</Link>
        <div className="meta">
          <span>{siteName(row.site_id)} · {row.type}{row.last_new_chapter_at && ` · new ${ago(row.last_new_chapter_at, now)}`}</span>
          <StatusPills row={row} now={now} />
        </div>
      </div>
      <div className="run" aria-hidden="true">
        {Array.from({ length: ticks }, (_, i) => <i key={i} />)}
        {row.unread > RUN_MAX && <span>+{row.unread - RUN_MAX}</span>}
      </div>
      <div className="figure">{row.unread}<small>unread</small></div>
      {row.next_position !== null && row.next_path ? (
        <ChapterLink seriesId={row.series_id} position={row.next_position} href={chapterUrl(row.base_url, row.next_path)} label={row.next_label ?? ''} className="btn action">
          Read {shortLabel(row.next_label)}
        </ChapterLink>
      ) : <span />}
    </div>
  );
}

// "Chapter 15" -> "ch. 15"; other labels pass through.
export const shortLabel = (label: string | null) => (label ?? 'next').replace(/^chapter\s*/i, 'ch. ');

// A caught-up series: compact, no figure.
export function ShelfItem({ row, now }: { row: DashboardRow; now: Date }) {
  return (
    <div className="item">
      <CoverImage src={row.cover_url} lazy />
      <div className="body">
        <Link href={`/series/${row.series_id}`} className="title">{row.title}</Link>
        <div className="meta">
          <span>{row.last_new_chapter_at ? `Last chapter ${ago(row.last_new_chapter_at, now)}` : siteName(row.site_id)}</span>
          <StatusPills row={row} now={now} />
        </div>
      </div>
    </div>
  );
}
