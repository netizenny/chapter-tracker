// Hourly digest job (GitHub Actions). Sends each due user one email listing new chapters; skips users with nothing new.
import { createClient } from '@supabase/supabase-js';
import { digestItems, isDigestDue, renderDigest, renderWebhookText, webhookBody } from '../src/lib/digest';
import { createMailer } from '../src/lib/mailer';
import type { Chapter, Series, UserSettings } from '../src/lib/types';
import { isSafeWebhookUrl } from '../src/lib/url';

const PAGE = 1000;

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} must be set`);
  return v;
};

async function main() {
  const sb = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const mailer = createMailer();
  if (!mailer) throw new Error('Set GMAIL_USER + GMAIL_APP_PASSWORD (or RESEND_API_KEY + RESEND_FROM)');
  const testTo = process.env.TEST_EMAIL_TO;
  if (testTo) {
    await mailer.send({ to: testTo, subject: 'Chapter Tracker test email', text: 'Digest email delivery works.' });
    console.log(`test email sent via ${mailer.provider}`);
    return;
  }
  const app = env('APP_URL');
  const now = new Date();

  const settings: UserSettings[] = [];
  for (let fromIdx = 0; ; fromIdx += PAGE) {
    const { data, error } = await sb.from('user_settings').select('*').eq('email_enabled', true).order('user_id').range(fromIdx, fromIdx + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = (data ?? []) as UserSettings[];
    settings.push(...page);
    if (page.length < PAGE) break;
  }
  const { data: sites } = await sb.from('sites').select('id, base_url');
  const baseUrls = Object.fromEntries((sites ?? []).map((s) => [s.id, s.base_url]));
  let sent = 0, empty = 0, failed = 0;

  for (const s of settings) {
    if (!isDigestDue(s, now)) continue;
    try {
      const since = s.last_digest_at ?? new Date(now.getTime() - 24 * 3600_000).toISOString();
      const { data: follows, error: fErr } = await sb.from('follows').select('created_at, status, muted, series(*)').eq('user_id', s.user_id);
      if (fErr) throw new Error(fErr.message);
      const fl = (follows ?? []).map((f) => ({
        created_at: f.created_at as string,
        status: (f.status as string | undefined) ?? 'reading',
        muted: Boolean(f.muted),
        series: f.series as unknown as Series,
      }));
      const ids = fl.map((f) => f.series.id);
      const chapters: Chapter[] = [];
      if (ids.length) {
        for (let fromIdx = 0; ; fromIdx += PAGE) {
          const { data, error: cErr } = await sb.from('chapters').select('*')
            .in('series_id', ids).eq('is_backfill', false).eq('removed', false).gt('discovered_at', since)
            .lte('discovered_at', now.toISOString()) // a check may be adding chapters right now; the next run sends those
            .order('discovered_at').order('id').range(fromIdx, fromIdx + PAGE - 1);
          if (cErr) throw new Error(cErr.message);
          const page = (data ?? []) as Chapter[];
          chapters.push(...page);
          if (page.length < PAGE) break;
        }
      }
      const items = digestItems(fl, chapters, since);
      if (items.length) {
        const { data: u } = await sb.auth.admin.getUserById(s.user_id);
        const to = u.user?.email;
        if (!to) throw new Error('user has no email');
        const unsub = `${app}/unsubscribe?token=${s.unsubscribe_token}`;
        const { subject, html, text } = renderDigest(items, baseUrls, unsub);
        await mailer.send({
          to, subject, html, text,
          headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
        });
        if (s.webhook_url && isSafeWebhookUrl(s.webhook_url)) {
          try {
            const wh = await fetch(s.webhook_url, {
              method: 'POST',
              redirect: 'error',
              headers: { 'content-type': 'application/json' },
              body: webhookBody(s.webhook_url, renderWebhookText(items, baseUrls)),
              signal: AbortSignal.timeout(10_000),
            });
            if (!wh.ok) console.error(`webhook returned HTTP ${wh.status} for ${s.user_id}`);
          } catch (whErr) {
            console.error(`webhook failed for ${s.user_id}:`, whErr instanceof Error ? whErr.message : whErr);
          }
        }
        sent++;
      } else empty++;
      // Mark the day done either way so an empty day is not re-checked every hour. Errors above skip this.
      const upd = await sb.from('user_settings').update({ last_digest_at: now.toISOString() }).eq('user_id', s.user_id);
      if (upd.error) throw new Error(upd.error.message);
    } catch (err) {
      failed++;
      console.error(`digest failed for ${s.user_id}:`, err instanceof Error ? err.message : err);
    }
  }
  console.log({ sent, empty, failed });
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
