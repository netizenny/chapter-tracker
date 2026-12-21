'use client';
import { useMemo, useState } from 'react';
import { ChapterLink } from '@/components/ChapterLink';
import { SetPosition } from '@/components/FollowControls';
import { siteName } from '@/components/SeriesCard';
import { chapterUrl } from '@/lib/adapters';
import type { Chapter } from '@/lib/types';

export type ChapterRow = Pick<Chapter, 'id' | 'label' | 'path' | 'position' | 'published_at'>;

export function SeriesChapters({
  seriesId,
  siteId,
  baseUrl,
  chapters,
  lastReadPosition,
}: {
  seriesId: string;
  siteId: string;
  baseUrl: string;
  chapters: ChapterRow[];
  lastReadPosition: number | null;
}) {
  const [filter, setFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [order, setOrder] = useState<'desc' | 'asc'>('desc');
  const last = lastReadPosition ?? -1;

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = chapters.filter((c) => {
      if (unreadOnly && c.position <= last) return false;
      if (q && !c.label.toLowerCase().includes(q)) return false;
      return true;
    });
    return order === 'desc' ? list : [...list].reverse();
  }, [chapters, filter, unreadOnly, order, last]);

  function jumpToLastRead() {
    document.getElementById('last-read-chapter')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return (
    <section>
      <div className="section-head">
        <h2>Chapters</h2>
        <span className="count num">{shown.length.toLocaleString()} shown</span>
      </div>
      {chapters.length > 0 && (
        <div className="toolbar" style={{ marginBottom: 12 }}>
          <input
            type="search"
            aria-label="Filter chapters"
            placeholder="Filter chapters…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <button type="button" onClick={() => setUnreadOnly((v) => !v)} aria-pressed={unreadOnly}>
            {unreadOnly ? 'Showing unread' : 'Unread only'}
          </button>
          <button type="button" onClick={() => setOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}>
            {order === 'desc' ? 'Newest first' : 'Oldest first'}
          </button>
          {lastReadPosition !== null && (
            <button type="button" className="text" onClick={jumpToLastRead}>Jump to last read</button>
          )}
        </div>
      )}
      {chapters.length === 0 ? (
        <div className="panel empty"><p>No chapters found on {siteName(siteId)} yet.</p></div>
      ) : shown.length === 0 ? (
        <div className="panel empty"><p>No chapters match the current filter.</p></div>
      ) : (
        <ul className="panel chapters">
          {shown.map((c) => {
            const read = c.position <= last;
            const isLast = c.position === lastReadPosition;
            return (
              <li key={c.id} id={isLast ? 'last-read-chapter' : undefined} className={read ? 'read' : undefined}>
                {read ? <span /> : <span className="dot" aria-label="Unread" />}
                <ChapterLink seriesId={seriesId} position={c.position} href={chapterUrl(baseUrl, c.path)} label={c.label}>{c.label}</ChapterLink>
                {c.published_at ? <time dateTime={c.published_at}>{c.published_at.slice(0, 10)}</time> : <span className="faint">—</span>}
                {isLast
                  ? <span className="pill here">Last read</span>
                  : <SetPosition seriesId={seriesId} position={c.position} className="text here">Read up to here</SetPosition>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
