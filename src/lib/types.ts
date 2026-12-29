// Row types mirroring supabase/migrations/0001_init.sql.

export type Site = { id: string; name: string; base_url: string; enabled: boolean };

export type Series = {
  id: string;
  site_id: string;
  slug: string;
  title: string;
  cover_url: string | null;
  type: 'manhwa' | 'novel';
  blocked_in_cloud: boolean;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_new_chapter_at: string | null;
  last_error: string | null;
  flagged: boolean;
};

export type Chapter = {
  id: string;
  series_id: string;
  source_chapter_id: string;
  label: string;
  path: string;
  position: number;
  published_at: string | null;
  discovered_at: string;
  is_backfill: boolean;
  removed: boolean;
};

export type FollowStatus = 'reading' | 'on_hold' | 'completed' | 'dropped';

export type Follow = {
  user_id: string;
  series_id: string;
  last_read_position: number | null;
  previous_read_position: number | null;
  status?: FollowStatus;
  muted?: boolean;
  notes?: string;
  created_at: string;
};

export type UserSettings = {
  user_id: string;
  email_enabled: boolean;
  digest_hour: number;
  timezone: string;
  digest_frequency?: 'instant' | 'daily' | 'weekly';
  digest_day?: number;
  webhook_url?: string | null;
  last_digest_at: string | null;
  unsubscribe_token: string;
};
