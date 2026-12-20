import { notFound, redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import type { SeriesRow } from '@/lib/checker';
import { seriesStatus } from '@/lib/dashboard';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Site } from '@/lib/types';
import { AdminView } from '@/components/views/AdminView';

export default async function Admin() {
  const auth = await getUser();
  if (!auth) redirect('/login');
  const { data: admin } = await auth.supabase.from('admins').select('user_id').maybeSingle();
  if (!admin) notFound();

  const { data: sites } = await auth.supabase.from('sites').select('*').order('id');
  // series_to_check is hidden from signed-in users; read it with the service role after the admin check above.
  const { data: series } = await createAdminClient().from('series_to_check').select('*').gt('follower_count', 0);
  const now = new Date();
  const failing = ((series ?? []) as SeriesRow[])
    .filter((s) => s.last_error || seriesStatus(s, now) !== 'ok' || s.flagged)
    .sort((a, b) => a.site_id.localeCompare(b.site_id) || a.title.localeCompare(b.title));

  return <AdminView sites={(sites ?? []) as Site[]} failing={failing} now={now} />;
}
