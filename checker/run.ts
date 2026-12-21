// Update checker. Cloud: `tsx checker/run.ts --mode=cloud` (GitHub Actions, service key in env).
// PC fallback: `tsx checker/run.ts --mode=pc` (reads .env.pc; talks to the web app with PC_CHECKER_TOKEN only).
import { existsSync } from 'node:fs';
import { Resend } from 'resend';
import { adapters } from '../src/lib/adapters';
import { createPoliteFetch } from '../src/lib/adapters/http';
import type { CheckResult } from '../src/lib/check';
import { applyResult, runChecker, selectSeriesToCheck, type SeriesRow } from '../src/lib/checker';
import { getCheckerDb } from '../src/lib/checker-db';

const RETRY_DELAYS_MS = [2_000, 5_000];
const PC_FETCH_TIMEOUT_MS = 90_000;

async function fetchWithRetry(url: URL, init: RequestInit, attempts = 3): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(PC_FETCH_TIMEOUT_MS) });
      if ((res.status === 502 || res.status === 503 || res.status === 504) && i < attempts - 1) {
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[i] ?? 5_000));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[i] ?? 5_000));
    }
  }
  throw lastErr;
}

async function main() {
  const mode = process.argv.includes('--mode=pc') ? 'pc' : process.argv.includes('--mode=cloud') ? 'cloud' : null;
  if (!mode) throw new Error('usage: tsx checker/run.ts --mode=cloud|pc');
  const http = createPoliteFetch();
  const log = (m: string) => console.log(m);

  if (mode === 'cloud') {
    const db = getCheckerDb();
    const list = await selectSeriesToCheck(db, 'cloud');
    const bySite = new Map<string, { checked: number; errors: number }>();
    const stats = await runChecker(list, {
      adapters,
      http,
      log,
      apply: async (s, r) => {
        const cur = bySite.get(s.site_id) ?? { checked: 0, errors: 0 };
        if (r.kind === 'ok') cur.checked++;
        else if (r.kind === 'error') cur.errors++;
        bySite.set(s.site_id, cur);
        await applyResult(db, s, r, 'cloud');
      },
    });
    console.log(`cloud: ${list.length} series`, stats);
    const alertTo = process.env.ADMIN_ALERT_EMAIL;
    const resendKey = process.env.RESEND_API_KEY;
    const resendFrom = process.env.RESEND_FROM;
    const brokenSites = [...bySite].filter(([, st]) => st.errors >= 2 && st.checked === 0);
    if (alertTo && resendKey && resendFrom && brokenSites.length > 0) {
      const resend = new Resend(resendKey);
      const summary = brokenSites.map(([siteId, st]) => `- ${siteId}: ${st.errors} errors, 0 succeeded`).join('\n');
      const res = await resend.emails.send({
        from: resendFrom,
        to: alertTo,
        subject: `Chapter Tracker alert: ${brokenSites.map(([id]) => id).join(', ')} failing`,
        text: `The cloud checker detected repeated failures with zero successes:\n\n${summary}\n\nCheck the adapter or site status in Admin.`,
      });
      if (res.error) console.error('admin alert failed:', res.error.message);
    }
    return;
  }

  if (existsSync('.env.pc')) process.loadEnvFile('.env.pc');
  const app = process.env.APP_URL, token = process.env.PC_CHECKER_TOKEN;
  if (!app || !token) throw new Error('APP_URL and PC_CHECKER_TOKEN must be set in .env.pc');
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const res = await fetchWithRetry(new URL('/api/pc-results', app), { headers });
  if (!res.ok) throw new Error(`listing blocked series failed: HTTP ${res.status}`);
  const { series } = (await res.json()) as { series: SeriesRow[] };
  const post = async (s: SeriesRow, result: CheckResult) => {
    const r = await fetchWithRetry(new URL('/api/pc-results', app), { method: 'POST', headers, body: JSON.stringify({ seriesId: s.id, result }) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  };
  const stats = await runChecker(series, { adapters, http, log, apply: post });
  console.log(`pc: ${series.length} series`, stats);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
