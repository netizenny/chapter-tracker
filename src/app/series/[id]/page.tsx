import { notFound, redirect } from 'next/navigation';
import { ChapterLink } from '@/components/ChapterLink';
import { SetPosition, Unfollow } from '@/components/FollowControls';
import { chapterUrl } from '@/lib/adapters';
import { getUser } from '@/lib/auth';
import type { DashboardRow } from '@/lib/dashboard';
import type { Chapter } from '@/lib/types';

type Row = Pick<Chapter, 'id' | 'label' | 'path' | 'position' | 'published_at'>;

export default async function SeriesPage({ params }: PageProps<'/series/[id]'>) {
  const { id } = await params;
  const auth = await getUser();
  if (!auth) redirect('/login');
  const { data: follow } = await auth.supabase.from('dashboard').select('*').eq('series_id', id).maybeSingle<DashboardRow>();
  if (!follow) notFound();

  const chapters: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await auth.supabase.from('chapters').select('id, label, path, position, published_at')
      .eq('series_id', id).eq('removed', false).order('position', { ascending: false }).range(from, from + 999);
    chapters.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const last = follow.last_read_position ?? -1;

  return (
    <>
      <h1>{follow.title}</h1>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <span className="muted">{follow.unread} unread · {chapters.length} chapters on {follow.site_id}</span>
        <SetPosition seriesId={id} position={null}>Mark all unread</SetPosition>
        {chapters[0] && <SetPosition seriesId={id} position={chapters[0].position}>Mark all read</SetPosition>}
        <Unfollow seriesId={id} />
      </div>
      <ul className="chapters">
        {chapters.map((c) => (
          <li key={c.id} className={c.position <= last ? 'read' : undefined}>
            <ChapterLink seriesId={id} position={c.position} href={chapterUrl(follow.base_url, c.path)} label={c.label}>{c.label}</ChapterLink>
            <span className="row">
              {c.published_at && <span className="muted">{new Date(c.published_at).toLocaleDateString()}</span>}
              {c.position !== follow.last_read_position && <SetPosition seriesId={id} position={c.position}>Read up to here</SetPosition>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
