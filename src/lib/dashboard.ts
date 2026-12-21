import type { FollowStatus } from './types';

// Row shape of the `dashboard` view (supabase/migrations/0003_dashboard.sql + 0005_reader_features.sql).
export type DashboardRow = {
  series_id: string;
  title: string;
  cover_url: string | null;
  type: 'manhwa' | 'novel';
  site_id: string;
  base_url: string;
  blocked_in_cloud: boolean;
  last_success_at: string | null;
  last_new_chapter_at: string | null;
  flagged: boolean;
  last_read_position: number | null;
  previous_read_position: number | null;
  unread: number;
  next_position: number | null;
  next_label: string | null;
  next_path: string | null;
  status?: FollowStatus;
  muted?: boolean;
  notes?: string;
};

export type Status = 'ok' | 'pc' | 'down';
const DOWN_AFTER_MS = 24 * 3600_000;

export function seriesStatus(s: Pick<DashboardRow, 'last_success_at' | 'blocked_in_cloud'>, now: Date): Status {
  if (!s.last_success_at || now.getTime() - Date.parse(s.last_success_at) > DOWN_AFTER_MS) return 'down';
  return s.blocked_in_cloud ? 'pc' : 'ok';
}

export function groupDashboard(rows: DashboardRow[]) {
  const active = rows.filter((r) => !r.status || r.status === 'reading');
  const paused = rows.filter((r) => r.status && r.status !== 'reading')
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  const fresh = active.filter((r) => r.unread > 0)
    .sort((a, b) => (b.last_new_chapter_at ?? '').localeCompare(a.last_new_chapter_at ?? ''));
  const caughtUp = active.filter((r) => r.unread === 0)
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  return { fresh, caughtUp, paused };
}
