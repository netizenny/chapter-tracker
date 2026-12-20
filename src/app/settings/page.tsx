import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/auth';
import type { UserSettings } from '@/lib/types';
import { SettingsView } from '@/components/views/SettingsView';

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
  return <SettingsView s={s} email={auth.user.email ?? ''} zones={Intl.supportedValuesOf('timeZone')} action={save} />;
}
