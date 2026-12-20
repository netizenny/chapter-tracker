import { ChapterLink } from '@/components/ChapterLink';
import { SetPosition, Unfollow } from '@/components/FollowControls';
import { ago, shortLabel, siteName, StatusPills } from '@/components/SeriesCard';
import { chapterUrl } from '@/lib/adapters';
import type { DashboardRow } from '@/lib/dashboard';
import type { Chapter } from '@/lib/types';

export type ChapterRow = Pick<Chapter, 'id' | 'label' | 'path' | 'position' | 'published_at'>;

export function SeriesView({ follow, chapters, now = new Date() }: { follow: DashboardRow; chapters: ChapterRow[]; now?: Date }) {
  const id = follow.series_id;
  const last = follow.last_read_position ?? -1;
  const lastRead = chapters.find((c) => c.position === follow.last_read_position);
  return (
    <>
      <div className="panel object">
        {follow.cover_url ? <img className="cover" src={follow.cover_url} alt="" /> : <div className="cover" />}
        <div>
          <h1>{follow.title}</h1>
          <div className="meta row">
            <span>{siteName(follow.site_id)} · {follow.type} · <span className="num">{chapters.length.toLocaleString()}</span> chapters</span>
            <StatusPills row={follow} now={now} />
          </div>
          <div className="figure">{follow.unread}<small>unread</small></div>
        </div>
        <div className="actions">
          {follow.next_position !== null && follow.next_path && (
            <ChapterLink seriesId={id} position={follow.next_position} href={chapterUrl(follow.base_url, follow.next_path)} label={follow.next_label ?? ''} className="btn primary">
              Read {shortLabel(follow.next_label)}
            </ChapterLink>
          )}
          {chapters[0] && follow.unread > 0 && <SetPosition seriesId={id} position={chapters[0].position}>Mark all read</SetPosition>}
          {last >= 0 && <SetPosition seriesId={id} position={null} className="text">Mark all unread</SetPosition>}
          <Unfollow seriesId={id} />
        </div>
      </div>

      <div className="reading section">
        <section>
        <div className="section-head"><h2>Chapters</h2><span className="count">Newest first</span></div>
        {chapters.length === 0 ? <div className="panel empty"><p>No chapters found on {siteName(follow.site_id)} yet.</p></div> : (
          <ul className="panel chapters">
            {chapters.map((c) => {
              const read = c.position <= last;
              return (
                <li key={c.id} className={read ? 'read' : undefined}>
                  {read ? <span /> : <span className="dot" aria-label="Unread" />}
                  <ChapterLink seriesId={id} position={c.position} href={chapterUrl(follow.base_url, c.path)} label={c.label}>{c.label}</ChapterLink>
                  {c.published_at ? <time dateTime={c.published_at}>{c.published_at.slice(0, 10)}</time> : <span className="faint">—</span>}
                  {c.position === follow.last_read_position
                    ? <span className="pill here">Last read</span>
                    : <SetPosition seriesId={id} position={c.position} className="text here">Read up to here</SetPosition>}
                </li>
              );
            })}
          </ul>
        )}
        </section>
        <aside className="panel facts" aria-label="Reading">
          <dl>
            <div><dt>Last read</dt><dd>{lastRead?.label ?? '—'}</dd></div>
            <div><dt>Newest</dt><dd>{chapters[0]?.label ?? '—'}</dd></div>
            <div><dt>Newest came out</dt><dd>{ago(chapters[0]?.published_at ?? null, now) ?? '—'}</dd></div>
            <div><dt>Last checked</dt><dd>{ago(follow.last_success_at, now) ?? 'Never'}</dd></div>
            <div><dt>Source</dt><dd><a href={follow.base_url} target="_blank" rel="noopener noreferrer">{siteName(follow.site_id)}</a></dd></div>
          </dl>
        </aside>
      </div>
    </>
  );
}
