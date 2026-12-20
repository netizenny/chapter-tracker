import Link from 'next/link';
import { chapterUrl } from '@/lib/adapters';
import { seriesStatus, type DashboardRow } from '@/lib/dashboard';
import { ChapterLink } from './ChapterLink';

const STATUS_TEXT = { down: 'source down', pc: 'checked by PC', ok: '' } as const;

export function SeriesCard({ row, now }: { row: DashboardRow; now: Date }) {
  const status = seriesStatus(row, now);
  return (
    <div className="card">
      {row.cover_url ? <img src={row.cover_url} alt="" loading="lazy" /> : <div className="cover" />}
      <div>
        <Link href={`/series/${row.series_id}`} className="title">{row.title}</Link>
        <div className="meta">
          {row.site_id} · {row.type}
          {status !== 'ok' && <span className={`pill ${status}`}>{STATUS_TEXT[status]}</span>}
          {row.flagged && <span className="pill flag" title="A chapter disappeared from the source">changed</span>}
        </div>
      </div>
      <div style={{ display: 'grid', gap: '0.4rem', justifyItems: 'end' }}>
        {row.unread > 0 && <span className="badge" aria-label={`${row.unread} unread`}>{row.unread}</span>}
        {row.next_position !== null && row.next_path && (
          <ChapterLink seriesId={row.series_id} position={row.next_position} href={chapterUrl(row.base_url, row.next_path)} label={row.next_label ?? ''} className="btn primary">
            Continue
          </ChapterLink>
        )}
      </div>
    </div>
  );
}
