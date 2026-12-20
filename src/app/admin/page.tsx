import { notFound, redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import type { SeriesRow } from '@/lib/checker';
import { seriesStatus } from '@/lib/dashboard';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Site } from '@/lib/types';
import { SiteRow } from './SiteRow';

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

  return (
    <>
      <h1>Admin</h1>
      <h2>Sites</h2>
      <p className="muted">When a site moves to a new domain, change its base URL here. Every chapter link updates.</p>
      <table>
        <thead><tr><th>Site</th><th>Base URL</th><th>On</th><th /></tr></thead>
        <tbody>{(sites as Site[] ?? []).map((s) => <SiteRow key={s.id} site={s} />)}</tbody>
      </table>
      <h2>Series needing attention ({failing.length})</h2>
      {failing.length === 0 ? <p className="muted">All followed series checked fine.</p> : (
        <table>
          <thead><tr><th>Series</th><th>Status</th><th>Last success</th><th>Last error</th></tr></thead>
          <tbody>
            {failing.map((s) => (
              <tr key={s.id}>
                <td>{s.title}<div className="muted">{s.site_id} · {s.follower_count} following</div></td>
                <td>{seriesStatus(s, now)}{s.blocked_in_cloud && ' · blocked in cloud'}{s.flagged && ' · chapter removed'}</td>
                <td className="muted">{s.last_success_at ? new Date(s.last_success_at).toLocaleString() : 'never'}</td>
                <td className="muted">{s.last_error ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
