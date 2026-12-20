import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/auth';
import type { UserSettings } from '@/lib/types';
import { TimezoneDefault } from './TimezoneDefault';

async function save(form: FormData) {
  'use server';
  const auth = await getUser();
  if (!auth) redirect('/login');
  const hour = Number(form.get('digest_hour'));
  const timezone = String(form.get('timezone') ?? '');
  const enabled = form.get('email_enabled') === 'on';
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) throw new Error('bad hour');
  if (!Intl.supportedValuesOf('timeZone').includes(timezone) && timezone !== 'UTC') throw new Error('bad time zone');
  const { data: cur } = await auth.supabase.from('user_settings').select('last_digest_at').eq('user_id', auth.user.id).maybeSingle();
  // First time on: start counting from now, not from when the user first followed things.
  const last = enabled && !cur?.last_digest_at ? new Date().toISOString() : cur?.last_digest_at ?? null;
  await auth.supabase.from('user_settings').upsert({ user_id: auth.user.id, email_enabled: enabled, digest_hour: hour, timezone, last_digest_at: last });
  revalidatePath('/settings');
}

export default async function Settings() {
  const auth = await getUser();
  if (!auth) redirect('/login');
  const { data } = await auth.supabase.from('user_settings').select('*').eq('user_id', auth.user.id).maybeSingle<UserSettings>();
  const s = data ?? { email_enabled: false, digest_hour: 21, timezone: '', last_digest_at: null };
  const zones = Intl.supportedValuesOf('timeZone');
  return (
    <>
      <h1>Settings</h1>
      <form action={save} className="form">
        <label className="row" style={{ display: 'flex' }}>
          <input type="checkbox" name="email_enabled" defaultChecked={s.email_enabled} /> Daily email when new chapters are out
        </label>
        <p className="muted" style={{ margin: 0 }}>Sent to {auth.user.email}. Skipped on days with nothing new.</p>
        <label>
          Send at
          <select name="digest_hour" defaultValue={s.digest_hour}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
        </label>
        <label>
          Time zone
          <TimezoneDefault saved={s.timezone} zones={zones} />
        </label>
        <div><button className="primary">Save</button></div>
      </form>
    </>
  );
}
