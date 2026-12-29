import { chapterUrl } from './adapters';
import type { Chapter, Series, UserSettings } from './types';

type DueFields = Pick<UserSettings, 'email_enabled' | 'digest_hour' | 'timezone' | 'last_digest_at' | 'digest_frequency' | 'digest_day'>;

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function localParts(d: Date, timeZone: string) {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23' });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23' });
  }
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: WEEKDAYS[p.weekday] ?? 0 };
}

/** True when the user's most recent scheduled local slot (daily, or weekly on the chosen weekday) has passed
 * and no digest was sent since. Instant users are due on every run. A late job run still sends, even after midnight: GitHub can delay runs by hours. */
export function isDigestDue(s: DueFields, now: Date): boolean {
  if (!s.email_enabled) return false;
  if (s.digest_frequency === 'instant') return true;
  const here = localParts(now, s.timezone);
  const weekly = s.digest_frequency === 'weekly';
  let daysBack = weekly ? (here.weekday - (s.digest_day ?? 0) + 7) % 7 : 0;
  if (daysBack === 0 && here.hour < s.digest_hour) daysBack = weekly ? 7 : 1;
  if (!s.last_digest_at) return daysBack === 0;
  const slotDate = new Date(Date.parse(here.date) - daysBack * 86_400_000).toISOString().slice(0, 10);
  const last = localParts(new Date(s.last_digest_at), s.timezone);
  return last.date < slotDate || (last.date === slotDate && last.hour < s.digest_hour);
}

export type DigestItem = { series: Series; newChapters: Chapter[] };

export function digestItems(
  follows: Array<{ series: Series; created_at: string; muted?: boolean; status?: string }>,
  chapters: Chapter[],
  since: string | null,
): DigestItem[] {
  return follows
    .filter((f) => !f.muted && (!f.status || f.status === 'reading'))
    .map(({ series, created_at }) => {
      const from = since && since > created_at ? since : created_at;
      const newChapters = chapters
        .filter((c) => c.series_id === series.id && !c.is_backfill && !c.removed && c.discovered_at > from)
        .sort((a, b) => a.position - b.position);
      return { series, newChapters };
    })
    .filter((i) => i.newChapters.length > 0);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function renderDigest(items: DigestItem[], baseUrls: Record<string, string>, unsubscribeUrl: string) {
  const total = items.reduce((n, i) => n + i.newChapters.length, 0);
  const subject = `${total} new chapter${total === 1 ? '' : 's'} in ${items.length} series`;
  const link = (i: DigestItem, c: Chapter) => chapterUrl(baseUrls[i.series.site_id], c.path);
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px">
<h2 style="margin:0 0 12px">${esc(subject)}</h2>
${items.map((i) => `<h3 style="margin:16px 0 4px">${esc(i.series.title)}</h3>
<ul style="margin:0;padding-left:18px">${i.newChapters.map((c) => `<li><a href="${esc(link(i, c))}">${esc(c.label)}</a></li>`).join('')}</ul>`).join('\n')}
<p style="margin-top:24px;font-size:12px;color:#777"><a href="${esc(unsubscribeUrl)}">Unsubscribe</a> from these emails.</p>
</div>`;
  const text = [subject, '', ...items.flatMap((i) => [i.series.title, ...i.newChapters.map((c) => `  ${c.label}: ${link(i, c)}`), '']), `Unsubscribe: ${unsubscribeUrl}`].join('\n');
  return { subject, html, text };
}

/** Request body for a webhook. Slack wants `text`, single-star bold and escaped &<>; Discord wants `content`. */
export function webhookBody(url: string, message: string): string {
  if (new URL(url).hostname !== 'hooks.slack.com') return JSON.stringify({ content: message });
  return JSON.stringify({ text: message.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replaceAll('**', '*') });
}

/** Concise webhook message listing new chapters. */
export function renderWebhookText(items: DigestItem[], baseUrls: Record<string, string>): string {
  const total = items.reduce((n, i) => n + i.newChapters.length, 0);
  const header = `**${total} new chapter${total === 1 ? '' : 's'} in ${items.length} series**`;
  const lines = items.flatMap((i) => [
    `\n**${i.series.title}**`,
    ...i.newChapters.slice(0, 5).map((c) => `• ${c.label} — ${chapterUrl(baseUrls[i.series.site_id], c.path)}`),
    ...(i.newChapters.length > 5 ? [`• …and ${i.newChapters.length - 5} more`] : []),
  ]);
  return [header, ...lines].join('\n').slice(0, 1950);
}
