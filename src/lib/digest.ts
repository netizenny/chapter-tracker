import { chapterUrl } from './adapters';
import type { Chapter, Series, UserSettings } from './types';

type DueFields = Pick<UserSettings, 'email_enabled' | 'digest_hour' | 'timezone' | 'last_digest_at'>;

function localParts(d: Date, timeZone: string) {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  } catch {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  }
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/** True from the user's chosen local hour until midnight, at most once per local calendar day
 * (GitHub cron runs are often late or skipped, so an exact-hour match would drop days). */
export function isDigestDue(s: DueFields, now: Date): boolean {
  if (!s.email_enabled) return false;
  const here = localParts(now, s.timezone);
  if (here.hour < s.digest_hour) return false;
  return !s.last_digest_at || localParts(new Date(s.last_digest_at), s.timezone).date < here.date;
}

export type DigestItem = { series: Series; newChapters: Chapter[] };

export function digestItems(follows: Array<{ series: Series; created_at: string }>, chapters: Chapter[], since: string | null): DigestItem[] {
  return follows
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
