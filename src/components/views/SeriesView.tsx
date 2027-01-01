import { ChapterLink } from '@/components/ChapterLink';
import { CoverImage } from '@/components/CoverImage';
import { PositionSelect, SetPosition, Unfollow } from '@/components/FollowControls';
import { ago, shortLabel, siteName, StatusPills } from '@/components/SeriesCard';
import { SeriesChapters, type ChapterRow } from '@/components/SeriesChapters';
import { CheckNowButton, SeriesMetaControls } from '@/components/SeriesMetaControls';
import { chapterUrl } from '@/lib/adapters';
import type { DashboardRow } from '@/lib/dashboard';

export type { ChapterRow };

export function SeriesView({ follow, chapters, now = new Date() }: { follow: DashboardRow; chapters: ChapterRow[]; now?: Date }) {
  const id = follow.series_id;
  const last = follow.last_read_position ?? -1;
  return (
    <>
      <div className="panel object">
        <CoverImage src={follow.cover_url} />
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
          <CheckNowButton seriesId={id} />
          {chapters[0] && follow.unread > 0 && <SetPosition seriesId={id} position={chapters[0].position} label={chapters[0].label}>Mark all read</SetPosition>}
          {last >= 0 && <SetPosition seriesId={id} position={null} className="text">Mark all unread</SetPosition>}
          <Unfollow seriesId={id} />
        </div>
      </div>

      <div className="reading section">
        <SeriesChapters
          seriesId={id}
          siteId={follow.site_id}
          baseUrl={follow.base_url}
          chapters={chapters}
          lastReadPosition={follow.last_read_position}
        />
        <aside className="panel facts" aria-label="Reading">
          <dl>
            <div><dt>Last read</dt><dd>{chapters.length > 0 ? <PositionSelect seriesId={id} chapters={chapters} last={follow.last_read_position} /> : '—'}</dd></div>
            <div><dt>Newest</dt><dd>{chapters[0]?.label ?? '—'}</dd></div>
            <div><dt>Newest came out</dt><dd>{ago(chapters[0]?.published_at ?? null, now) ?? '—'}</dd></div>
            <div><dt>Last checked</dt><dd>{ago(follow.last_success_at, now) ?? 'Never'}</dd></div>
            <div><dt>Source</dt><dd><a href={follow.base_url} target="_blank" rel="noopener noreferrer">{siteName(follow.site_id)}</a></dd></div>
          </dl>
          <SeriesMetaControls
            seriesId={id}
            initialStatus={follow.status ?? 'reading'}
            initialMuted={Boolean(follow.muted)}
            initialNotes={follow.notes ?? ''}
          />
        </aside>
      </div>
    </>
  );
}
