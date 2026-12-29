import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getUser } from '@/lib/auth';
import type { SaveResult } from '@/components/SettingsForm';
import type { UserSettings } from '@/lib/types';
import { isSafeWebhookUrl } from '@/lib/url';
import { SettingsView } from '@/components/views/SettingsView';

async function save(form: FormData): Promise<SaveResult> {
  'use server';
  const auth = await getUser();
  if (!auth) redirect('/login');
  const hour = Number(form.get('digest_hour'));
  const timezone = String(form.get('timezone') ?? '');
  const enabled = form.get('email_enabled') === 'on';
  const rawFreq = form.get('digest_frequency');
  const freq = rawFreq === 'weekly' || rawFreq === 'instant' ? rawFreq : 'daily';
  const day = form.get('digest_day') !== null ? Number(form.get('digest_day')) : 0;
  const rawWebhook = String(form.get('webhook_url') ?? '').trim();

  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return { ok: false, error: 'Pick a valid hour (0–23).' };
  if (!Intl.supportedValuesOf('timeZone').includes(timezone) && timezone !== 'UTC') return { ok: false, error: 'Pick a valid time zone.' };
  if (!Number.isInteger(day) || day < 0 || day > 6) return { ok: false, error: 'Pick a valid day of week.' };
  if (rawWebhook && !isSafeWebhookUrl(rawWebhook)) return { ok: false, error: 'Webhook URL must be a Discord or Slack webhook URL.' };

  const { data: cur } = await auth.supabase.from('user_settings').select('last_digest_at').eq('user_id', auth.user.id).maybeSingle();
  // First time on: start counting from now, not from when the user first followed things.
  const last = enabled && !cur?.last_digest_at ? new Date().toISOString() : cur?.last_digest_at ?? null;
  const { error } = await auth.supabase.from('user_settings').upsert({
    user_id: auth.user.id,
    email_enabled: enabled,
    digest_hour: hour,
    timezone,
    digest_frequency: freq,
    digest_day: day,
    webhook_url: rawWebhook || null,
    last_digest_at: last,
  });
  if (error) {
    console.error('save settings error:', error);
    return { ok: false, error: 'Could not save settings.' };
  }
  revalidatePath('/settings');
  return { ok: true };
}

export const metadata: Metadata = { title: 'Settings' };

export default async function Settings() {
  const auth = await getUser();
  if (!auth) redirect('/login');
  const { data, error } = await auth.supabase.from('user_settings').select('*').eq('user_id', auth.user.id).maybeSingle<UserSettings>();
  // Showing defaults here would let Save overwrite the real settings.
  if (error) {
    console.error('settings load error:', error);
    throw new Error('settings load failed');
  }
  const s = {
    email_enabled: data?.email_enabled ?? false,
    digest_hour: data?.digest_hour ?? 21,
    timezone: data?.timezone ?? '',
    digest_frequency: data?.digest_frequency ?? 'daily',
    digest_day: data?.digest_day ?? 0,
    webhook_url: data?.webhook_url ?? '',
  };
  return <SettingsView s={s} email={auth.user.email ?? ''} zones={Intl.supportedValuesOf('timeZone')} action={save} />;
}
