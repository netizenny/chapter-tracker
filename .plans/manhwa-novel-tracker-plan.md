# Manhwa & Novel Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Website where users follow manhwa/novel series from several scanlation sites, see unread counts, mark chapters read by clicking through, and get an optional daily digest email.

**Architecture:** Next.js app (Vercel) reads/writes Supabase Postgres with row-level security. One Node checker script (`checker/run.ts`) fetches chapter lists through per-site adapters. GitHub Actions runs it in the cloud, and Windows Task Scheduler runs it on the owner's PC for sites that block the cloud. A second scheduled job sends digests via Resend.

**Tech Stack:** Next.js 15 (App Router, TypeScript), Supabase (Postgres, Google OAuth, `@supabase/ssr`, `@supabase/supabase-js`), `cheerio` for HTML parsing, Vitest, `tsx` for scripts, Resend, GitHub Actions.

**Spec:** `.plans/manhwa-novel-tracker-spec.md`

## Global Constraints

- Sign-in: Google OAuth only. No password storage.
- Follow cap: **100** series per user, enforced in the DB (trigger), not just UI.
- Unread count = number of chapter entries after the last-read entry, by `position`. Never parse chapter labels as numbers.
- One source per follow. No multi-source merging.
- Cloud check schedule: every **2 hours** (`0 */2 * * *`). Digest job: **hourly** (`5 * * * *`).
- Series with zero followers are not checked.
- `source down` badge when no successful check (cloud or PC) for **24h**.
- Digest skipped when nothing new. Every digest has an unsubscribe link.
- The first fetch of a series never counts toward any digest (backfill).
- Links only: never store or rehost chapter content or images except the cover URL.
- Politeness: max **2** concurrent requests per site, ≥ **1500 ms** between requests to the same site, stop a site's batch after **3** consecutive 403/429/challenge responses.
- Secrets (Supabase service key, `PC_CHECKER_TOKEN`, `RESEND_API_KEY`) only in env vars or GitHub secrets, never in client code.
- Launch sites: Asura Scans, Reaper Scans, chikari.moe. **Task 5's chikari adapter is blocked until the owner confirms the exact domain and type.**

## Review Focus

1. User's last-read chapter disappears from the source (site re-uploads or deletes): unread count must not go negative or jump to the full list; series gets flagged. Test in Task 2.
2. Site moves domain mid-life: existing chapter links must still open on the new domain after admin edits `base_url`. Test in Task 3 (`chapterUrl`).
3. A Cloudflare challenge page returns HTTP 200 with challenge HTML: the checker must treat it as blocked, not as "zero chapters" (which would wipe nothing but would hide new ones). Test in Task 6.
4. Undo pressed twice, or after a newer click: Undo restores only the one previous position, and a second Undo is a no-op. Test in Task 2.
5. Digest time zone: a user at `digest_hour=21` in `Pacific/Auckland` gets exactly one email per local day, including DST change days. Test in Task 10.

---

## File Structure

```
supabase/migrations/0001_init.sql     schema, RLS, follow-cap trigger, seed sites
src/lib/types.ts                      shared row + adapter types
src/lib/progress.ts                   unread count, mark-read, undo (pure)
src/lib/adapters/index.ts             Adapter interface, registry, chapterUrl()
src/lib/adapters/http.ts              polite fetch + block detection
src/lib/adapters/asura.ts             Asura adapter
src/lib/adapters/reaper.ts            Reaper adapter
src/lib/adapters/chikari.ts           chikari.moe adapter (blocked, see constraints)
src/lib/check.ts                      checkSeries(): merge chapters, statuses
src/lib/digest.ts                     digest selection + time-zone due check (pure)
src/lib/supabase/{server,client,admin}.ts  Supabase clients
checker/run.ts                        CLI: --mode=cloud|pc
checker/digest.ts                     CLI: send due digests
checker/pc-task.ps1                   Task Scheduler registration
.github/workflows/check.yml           2h cron
.github/workflows/digest.yml          hourly cron
src/app/login/page.tsx, src/app/auth/callback/route.ts
src/app/page.tsx                      dashboard
src/app/search/page.tsx + src/app/api/search/route.ts
src/app/api/follows/route.ts          follow / unfollow
src/app/api/read/route.ts             mark-read, undo, set position
src/app/api/pc-results/route.ts       PC fallback upload
src/app/settings/page.tsx             email + digest time
src/app/unsubscribe/route.ts
src/app/admin/page.tsx                site URLs, failing series
public/manifest.webmanifest           PWA
tests/**                              Vitest, mirrors src paths; tests/fixtures/<site>/*.html
```

---

### Task 1: Scaffold, schema and RLS

**Files:**
- Create: Next.js app (`npx create-next-app@latest . --ts --app --eslint --src-dir --no-tailwind`), `vitest.config.ts`, `supabase/migrations/0001_init.sql`, `src/lib/types.ts`, `src/lib/supabase/{server,client,admin}.ts`, `.env.example`
- Test: `tests/db/schema.test.sql` (run with `supabase test db`, pgTAP)

**Interfaces:**
- Produces tables (all `id uuid default gen_random_uuid()` unless noted):
  - `sites(id text pk, name text, base_url text, enabled bool default true)` — seed rows `asura`, `reaper`, `chikari` (chikari `enabled=false`).
  - `series(id, site_id text fk, slug text, title text, cover_url text, type text check in ('manhwa','novel'), blocked_in_cloud bool default false, last_checked_at timestamptz, last_success_at timestamptz, last_new_chapter_at timestamptz, last_error text, flagged bool default false, unique(site_id, slug))`
  - `chapters(id, series_id fk on delete cascade, source_chapter_id text, label text, path text, position int, published_at timestamptz, discovered_at timestamptz default now(), is_backfill bool default false, removed bool default false, unique(series_id, source_chapter_id))`
  - `follows(user_id uuid fk auth.users, series_id fk, last_read_position int, previous_read_position int, created_at timestamptz default now(), primary key(user_id, series_id))`
  - `user_settings(user_id pk fk auth.users, email_enabled bool default false, digest_hour int check 0..23 default 21, timezone text default 'UTC', last_digest_at timestamptz, unsubscribe_token uuid default gen_random_uuid())`
  - `admins(user_id pk)`
- RLS: `follows`, `user_settings` → owner only (`user_id = auth.uid()`). `series`, `chapters`, `sites` → select for `authenticated`; writes only via service role. `sites` update allowed when `auth.uid() in (select user_id from admins)`.
- Trigger `enforce_follow_cap` on `follows` insert: raise `'follow_cap_reached'` when the user already has 100 rows.
- `src/lib/types.ts` exports `Site`, `Series`, `Chapter`, `Follow`, `UserSettings` matching the columns (camelCase not needed; keep snake_case row types).

- [ ] **Step 1: Write pgTAP tests**: user A cannot select user B's `follows`; 101st follow insert throws `follow_cap_reached`; non-admin update of `sites` affects 0 rows.
- [ ] **Step 2: Run** `supabase start` then `supabase test db` — Expected: FAIL (tables missing).
- [ ] **Step 3: Write `0001_init.sql`** with the tables, RLS policies, trigger and seed above. `base_url` seeds: `https://asuracomic.net`, `https://reaperscans.com`, `https://chikari.moe` (placeholder until confirmed).
- [ ] **Step 4: Run** `supabase db reset && supabase test db` — Expected: all PASS.
- [ ] **Step 5: Add Vitest** (`npm i -D vitest tsx`, script `"test": "vitest run"`), the three Supabase client helpers (server uses `@supabase/ssr` cookies; admin uses `SUPABASE_SERVICE_ROLE_KEY`, file starts with `import 'server-only'`). Run `npm test` — Expected: "No test files found" exit 0 is acceptable at this point (add `passWithNoTests: true`).
- [ ] **Step 6: Commit** `feat: scaffold app, schema, RLS`

---

### Task 2: Read progress logic (pure)

**Files:**
- Create: `src/lib/progress.ts`
- Test: `tests/lib/progress.test.ts`

**Interfaces:**
- Consumes: `Chapter`, `Follow` from `src/lib/types.ts`.
- Produces:
  - `unreadCount(chapters: Pick<Chapter,'position'|'removed'>[], lastReadPosition: number | null): number` — counts non-removed chapters with `position > lastReadPosition`; `null` means nothing read (all count).
  - `nextUnread<T extends Pick<Chapter,'position'|'removed'>>(chapters: T[], lastReadPosition: number | null): T | null`
  - `markRead(follow: Pick<Follow,'last_read_position'|'previous_read_position'>, clickedPosition: number): { last_read_position: number; previous_read_position: number | null }` — sets last to `clickedPosition` exactly, even when it is lower than the current position (spec: "that chapter and everything before it"); previous = old last.
  - `undoRead(follow): { last_read_position: number | null; previous_read_position: null }` — restores previous; if previous is already `null`, returns follow unchanged.

- [ ] **Step 1: Write failing tests**
```ts
const ch = (p: number, removed = false) => ({ position: p, removed });
test('unread counts entries after last read', () =>
  expect(unreadCount([ch(1), ch(2), ch(3), ch(4)], 2)).toBe(2));
test('null last read = all unread', () => expect(unreadCount([ch(1), ch(2)], null)).toBe(2));
test('removed chapters are not counted', () =>
  expect(unreadCount([ch(1), ch(2, true), ch(3)], 1)).toBe(1));
test('last-read chapter removed keeps position, no negative', () =>
  expect(unreadCount([ch(1), ch(2, true), ch(3)], 2)).toBe(1));
test('markRead stores previous', () =>
  expect(markRead({ last_read_position: 40, previous_read_position: 38 }, 45))
    .toEqual({ last_read_position: 45, previous_read_position: 40 }));
test('undo twice is a no-op the second time', () => {
  const once = undoRead({ last_read_position: 45, previous_read_position: 40 });
  expect(once).toEqual({ last_read_position: 40, previous_read_position: null });
  expect(undoRead(once)).toEqual(once);
});
test('nextUnread skips removed', () =>
  expect(nextUnread([ch(1), ch(2, true), ch(3)], 1)?.position).toBe(3));
```
- [ ] **Step 2: Run** `npx vitest run tests/lib/progress.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the four functions in `src/lib/progress.ts`.
- [ ] **Step 4: Run** same command — Expected: 7 PASS.
- [ ] **Step 5: Commit** `feat: unread count and mark-read logic`

---

### Task 3: Adapter interface, polite HTTP, Asura adapter

**Files:**
- Create: `src/lib/adapters/index.ts`, `src/lib/adapters/http.ts`, `src/lib/adapters/asura.ts`
- Test: `tests/lib/adapters/asura.test.ts`, `tests/lib/adapters/http.test.ts`, fixtures `tests/fixtures/asura/{search.html,series.html}` (save real pages once by hand; do not fetch live in tests)

**Interfaces:**
- Produces in `index.ts`:
```ts
export type SearchResult = { slug: string; title: string; coverUrl: string | null; type: 'manhwa' | 'novel' };
export type FetchedChapter = { sourceChapterId: string; label: string; path: string; publishedAt: string | null };
export interface Adapter {
  siteId: string;
  search(baseUrl: string, query: string, http: PoliteFetch): Promise<SearchResult[]>;
  fetchSeries(baseUrl: string, slug: string, http: PoliteFetch): Promise<{ title: string; coverUrl: string | null; chapters: FetchedChapter[] }>; // oldest -> newest
}
export const adapters: Record<string, Adapter>;
export function chapterUrl(baseUrl: string, path: string): string; // new URL(path, baseUrl).toString()
```
- Produces in `http.ts`:
```ts
export class BlockedError extends Error {}
export type PoliteFetch = (url: string) => Promise<string>; // throws BlockedError
export function createPoliteFetch(opts?: { minGapMs?: number; maxConcurrent?: number; fetchImpl?: typeof fetch }): PoliteFetch;
export function isChallengePage(status: number, body: string): boolean;
```
- `isChallengePage` true for status 403/429/503, or body containing `cf-chl`, `challenge-platform`, or `<title>Just a moment...</title>`.
- `createPoliteFetch`: per-host queue, defaults `minGapMs=1500`, `maxConcurrent=2`, User-Agent of a current desktop Chrome.
- Adapters store `path` (pathname + search) only, never the absolute URL — this is what makes domain moves work.

- [ ] **Step 1: Write failing tests**
  - `http.test.ts`: `isChallengePage(200, '<title>Just a moment...</title>')` → `true`; `isChallengePage(200, '<html>ok</html>')` → `false`; with fake `fetchImpl` returning 403, `createPoliteFetch(...)(url)` rejects with `BlockedError`; two calls to the same host with `minGapMs: 100` start ≥ 100 ms apart (use `vi.useFakeTimers`).
  - `asura.test.ts`: `fetchSeries` on fixture with stubbed `http` returning `series.html` → chapters non-empty, `chapters[0]` is the oldest, every `path` starts with `/`; `search` on fixture returns ≥ 1 result with non-empty `slug`; `chapterUrl('https://new-domain.com', '/series/x/chapter/5')` → `'https://new-domain.com/series/x/chapter/5'`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/adapters` — Expected: FAIL.
- [ ] **Step 3: Implement** `http.ts`, `index.ts`, `asura.ts` (cheerio; reverse the page's newest-first list if needed so output is oldest → newest).
- [ ] **Step 4: Run** same — Expected: PASS.
- [ ] **Step 5: Commit** `feat: adapter interface, polite fetch, asura adapter`

---

### Task 4: Reaper adapter

**Files:**
- Create: `src/lib/adapters/reaper.ts`; register in `index.ts`
- Test: `tests/lib/adapters/reaper.test.ts`, fixtures `tests/fixtures/reaper/{search.html,series.html}`

**Interfaces:** Consumes `Adapter`, `PoliteFetch` from Task 3. Produces `adapters.reaper`.

- [ ] **Step 1: Write failing tests** — same three assertions as Asura's `fetchSeries`/`search` tests against Reaper fixtures. If Reaper serves JSON from an API instead of HTML, save that JSON as the fixture and test the same outputs.
- [ ] **Step 2: Run** `npx vitest run tests/lib/adapters/reaper.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `reaper.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: reaper adapter`

### Task 5: chikari.moe adapter (BLOCKED on owner)

Same shape as Task 4 with `src/lib/adapters/chikari.ts` and fixtures in `tests/fixtures/chikari/`. Do not start until the owner confirms the exact domain and whether it is manhwa or novel. On completion, a migration `0002_enable_chikari.sql` sets the real `base_url` and `enabled=true`.

---

### Task 6: Check one series

**Files:**
- Create: `src/lib/check.ts`
- Test: `tests/lib/check.test.ts`

**Interfaces:**
- Consumes: `Adapter`, `BlockedError`, `PoliteFetch`.
- Produces:
```ts
export type CheckResult =
  | { kind: 'ok'; title: string; coverUrl: string | null; chapters: FetchedChapter[] }
  | { kind: 'blocked' }
  | { kind: 'error'; message: string };
export async function runCheck(adapter: Adapter, baseUrl: string, slug: string, http: PoliteFetch): Promise<CheckResult>;

export type ChapterUpsert = { source_chapter_id: string; label: string; path: string; position: number; published_at: string | null; is_backfill: boolean; removed: boolean };
export function planChapterWrites(existing: Pick<Chapter,'source_chapter_id'|'position'|'removed'>[], fetched: FetchedChapter[]): { upserts: ChapterUpsert[]; newCount: number; removedLastKnown: boolean };
```
- `planChapterWrites` rules: when `existing` is empty, every row gets `is_backfill: true` and `newCount: 0`. Otherwise new IDs get `is_backfill: false`. `position` = index in `fetched` (0-based) for fetched rows. Existing IDs missing from `fetched` keep their old position with `removed: true`. `removedLastKnown` is true when any existing non-removed row became removed (caller sets `series.flagged`).
- `runCheck` returns `blocked` on `BlockedError`; returns `error` when the adapter returns 0 chapters for a series that previously had some is decided by the caller, not here.

- [ ] **Step 1: Write failing tests**
  - first fetch of 3 chapters → 3 upserts, all `is_backfill: true`, `newCount: 0`.
  - existing `a,b`, fetched `a,b,c` → `newCount: 1`, `c` has `is_backfill: false`, `position: 2`.
  - existing `a,b,c`, fetched `a,c` → `b` upserted with `removed: true`, `removedLastKnown: true`, `c.position` = 1.
  - `runCheck` with adapter whose `fetchSeries` throws `BlockedError` → `{ kind: 'blocked' }`.
  - `runCheck` with `http` whose body is a challenge page (adapter uses `createPoliteFetch` with fake fetch returning 200 + `'<title>Just a moment...</title>'`) → `{ kind: 'blocked' }`.
- [ ] **Step 2: Run** `npx vitest run tests/lib/check.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `check.ts`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: series check and chapter diffing`

---

### Task 7: Checker CLI, cloud cron, PC fallback

**Files:**
- Create: `checker/run.ts`, `.github/workflows/check.yml`, `src/app/api/pc-results/route.ts`, `checker/pc-task.ps1`
- Test: `tests/checker/run.test.ts`, `tests/api/pc-results.test.ts`

**Interfaces:**
- Consumes: `adapters`, `createPoliteFetch`, `runCheck`, `planChapterWrites`.
- Produces:
  - `export async function selectSeriesToCheck(db, mode: 'cloud' | 'pc'): Promise<Series[]>` — series with ≥ 1 follow, on enabled sites; `cloud` → `blocked_in_cloud = false`; `pc` → `blocked_in_cloud = true`.
  - `export async function applyResult(db, series: Series, result: CheckResult, mode: 'cloud'|'pc'): Promise<void>` — on `ok`: upsert chapters, set `last_checked_at`, `last_success_at`, `last_error=null`, `last_new_chapter_at` when `newCount>0`, `flagged` when `removedLastKnown`; on `blocked` in cloud: set `blocked_in_cloud=true`; on `error`: set `last_error`. A PC `ok` leaves `blocked_in_cloud=true`.
  - CLI: `tsx checker/run.ts --mode=cloud` writes with the service role key directly. `--mode=pc` POSTs each `CheckResult` to `/api/pc-results` with header `Authorization: Bearer $PC_CHECKER_TOKEN` (the PC never holds the service key).
  - `POST /api/pc-results` body `{ seriesId: string; result: CheckResult }` → 401 without the exact token, else calls `applyResult(..., 'pc')` and returns 204.
  - Per-site stop: after 3 consecutive `blocked` results for a site in one run, skip that site's remaining series (they are marked blocked on the next run anyway).
  - Once a week (Sunday runs), cloud mode retries `blocked_in_cloud=true` series once and clears the flag on success.

- [ ] **Step 1: Write failing tests** (use a fake `db` object with in-memory arrays, not a live Supabase):
  - `selectSeriesToCheck(db,'cloud')` excludes zero-follower and blocked series; `'pc'` returns only blocked ones.
  - `applyResult` with `blocked` in cloud mode sets `blocked_in_cloud=true`.
  - `applyResult` with `ok` and `newCount 1` sets `last_new_chapter_at`.
  - three blocked results for site `asura` → fourth asura series is not fetched (spy on adapter).
  - `pc-results` route: missing token → 401; correct token → 204.
- [ ] **Step 2: Run** `npx vitest run tests/checker tests/api/pc-results.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `run.ts` and the route.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Add `check.yml`**: `on: schedule: - cron: '0 */2 * * *'` plus `workflow_dispatch`; Node 22; `npm ci`; `npx tsx checker/run.ts --mode=cloud`; env `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` from secrets.
- [ ] **Step 6: Add `pc-task.ps1`**: registers a Task Scheduler task running `npx tsx checker/run.ts --mode=pc` every 2 hours from the repo folder, reading `APP_URL` and `PC_CHECKER_TOKEN` from a local `.env.pc` (git-ignored).
- [ ] **Step 7: Manual check**: `npx tsx checker/run.ts --mode=cloud` against local Supabase with one followed Asura series → chapters rows appear, all `is_backfill=true`.
- [ ] **Step 8: Commit** `feat: checker CLI, cloud cron, PC fallback`

---

### Task 8: Auth, search and follow

**Files:**
- Create: `src/app/login/page.tsx`, `src/app/auth/callback/route.ts`, `src/middleware.ts`, `src/app/api/search/route.ts`, `src/app/search/page.tsx`, `src/app/api/follows/route.ts`
- Test: `tests/api/search.test.ts`, `tests/api/follows.test.ts`

**Interfaces:**
- Consumes: `adapters`, `createPoliteFetch`, `runCheck`, `planChapterWrites`, `applyResult`.
- Produces:
  - `GET /api/search?q=` → `{ sites: Array<{ siteId: string; ok: true; results: SearchResult[] } | { siteId: string; ok: false; error: 'unavailable' }> }`. Runs all enabled adapters in parallel, each with an 8 s timeout. `q` trimmed, 2–100 chars else 400.
  - `POST /api/follows { siteId, slug, startAt?: 'latest' | 'beginning' }` → upserts `series`, runs one immediate check (backfill), inserts follow with `last_read_position` = last position (`'latest'`, default) or `null` (`'beginning'`). Returns 409 `{ error: 'follow_cap_reached' }` when the trigger fires.
  - `DELETE /api/follows { seriesId }` → 204.
  - Middleware: unauthenticated requests to anything but `/login`, `/auth/*`, `/unsubscribe`, `/api/pc-results` redirect to `/login`.
  - On first sign-in, insert a `user_settings` row (callback route).

- [ ] **Step 1: Write failing tests**: search with one adapter throwing `BlockedError` → that site `ok:false, error:'unavailable'`, others `ok:true`; `q='a'` → 400; follow with fake db whose insert throws `follow_cap_reached` → 409; follow with `startAt` omitted → `last_read_position` = max position.
- [ ] **Step 2: Run** `npx vitest run tests/api` — Expected: FAIL.
- [ ] **Step 3: Implement** routes, login page (single "Sign in with Google" button via `supabase.auth.signInWithOAuth({ provider: 'google' })`), search page (results grouped by site, "unavailable, try later" for failed sites).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Manual check**: `npm run dev`, sign in with Google, search a known Asura title, follow it, row appears in `follows`.
- [ ] **Step 6: Commit** `feat: google auth, search, follow`

---

### Task 9: Dashboard, click-through read, undo, PWA

**Files:**
- Create: `src/app/page.tsx`, `src/app/series/[id]/page.tsx`, `src/app/api/read/route.ts`, `src/components/SeriesCard.tsx`, `src/components/UndoToast.tsx`, `public/manifest.webmanifest`, icons
- Test: `tests/api/read.test.ts`, `tests/lib/dashboard.test.ts`

**Interfaces:**
- Consumes: `unreadCount`, `nextUnread`, `markRead`, `undoRead`, `chapterUrl`.
- Produces:
  - `export function groupDashboard(rows: DashboardRow[]): { fresh: DashboardRow[]; caughtUp: DashboardRow[] }` in `src/lib/dashboard.ts`, where `DashboardRow = { series: Series; unread: number; status: 'ok' | 'pc' | 'down' }`. `fresh` = `unread > 0` sorted by `last_new_chapter_at` desc; `caughtUp` sorted by title.
  - `export function seriesStatus(s: Series, now: Date): 'ok' | 'pc' | 'down'` — `down` when `last_success_at` is null or older than 24h; else `pc` when `blocked_in_cloud`; else `ok`.
  - `POST /api/read { seriesId, action: 'click', position } | { seriesId, action: 'undo' } | { seriesId, action: 'set', position: number | null }` → returns updated follow.
  - Chapter links are `<a href={chapterUrl(...)} target="_blank" rel="noopener noreferrer">` and fire the `click` POST with `navigator.sendBeacon` so marking survives the tab switch. Then show `UndoToast` for 8 s.
  - Layout: CSS grid, 1 column under 640 px, cover grid above. Tabs All / Manhwa / Novel via `?type=` query.

- [ ] **Step 1: Write failing tests**: `groupDashboard` puts unread>0 series in `fresh`, newest first; `seriesStatus` with `last_success_at` 25h ago → `'down'`; with 1h ago and `blocked_in_cloud` → `'pc'`; read route `click` then `undo` returns to the original position; `undo` with no previous → unchanged.
- [ ] **Step 2: Run** `npx vitest run tests/api/read.test.ts tests/lib/dashboard.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** lib, route, pages, components, manifest.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Manual check**: on 375 px and 1280 px widths, dashboard shows the followed series; clicking "Continue" opens the source chapter in a new tab and unread drops; Undo restores it.
- [ ] **Step 6: Commit** `feat: dashboard, click-through read tracking, PWA`

---

### Task 10: Settings and daily digest

**Files:**
- Create: `src/lib/digest.ts`, `checker/digest.ts`, `src/app/settings/page.tsx`, `src/app/unsubscribe/route.ts`, `.github/workflows/digest.yml`
- Test: `tests/lib/digest.test.ts`

**Interfaces:**
- Produces:
  - `export function isDigestDue(s: Pick<UserSettings,'email_enabled'|'digest_hour'|'timezone'|'last_digest_at'>, now: Date): boolean` — true when enabled, local hour in `timezone` (via `Intl.DateTimeFormat`) equals `digest_hour`, and `last_digest_at` is null or on an earlier local date.
  - `export function digestItems(follows: Array<{ series: Series; created_at: string }>, chapters: Chapter[], since: string | null): Array<{ series: Series; newChapters: Chapter[] }>` — chapters with `is_backfill=false`, `removed=false`, `discovered_at > max(since, follow.created_at)`; series with zero new chapters omitted.
  - `checker/digest.ts`: for each due user, build items; if empty, set `last_digest_at=now` and send nothing; else send via Resend (from `RESEND_FROM`), then set `last_digest_at`. Email lists series title, chapter labels, links via `chapterUrl`, and `${APP_URL}/unsubscribe?token=${unsubscribe_token}`.
  - `GET /unsubscribe?token=` → sets `email_enabled=false` for that token, shows a plain confirmation page. Unknown token → same page (no info leak).
  - Settings page: email on/off, hour 0–23, time zone select (default from `Intl.DateTimeFormat().resolvedOptions().timeZone`).

- [ ] **Step 1: Write failing tests**:
  - `isDigestDue` with `digest_hour 21`, `timezone 'Pacific/Auckland'`, `now = 2026-04-05T08:30Z` (21:30 NZST, DST-end day) → `true`; same with `last_digest_at` = `2026-04-05T08:05Z` → `false`.
  - disabled → `false`.
  - `digestItems` excludes `is_backfill` chapters and chapters discovered before the follow's `created_at`.
  - `digestItems` returns `[]` when nothing new.
- [ ] **Step 2: Run** `npx vitest run tests/lib/digest.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `digest.ts`, `checker/digest.ts`, settings page, unsubscribe route.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Add `digest.yml`** (`cron: '5 * * * *'`, `workflow_dispatch`, secrets `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, `APP_URL`).
- [ ] **Step 6: Manual check**: set your digest hour to the current hour, insert a fake non-backfill chapter, run `npx tsx checker/digest.ts`, email arrives; run again, no second email.
- [ ] **Step 7: Commit** `feat: settings and daily digest`

---

### Task 11: Admin page

**Files:**
- Create: `src/app/admin/page.tsx`, `src/app/api/admin/sites/route.ts`
- Test: `tests/api/admin-sites.test.ts`

**Interfaces:**
- Produces: `PATCH /api/admin/sites { id, base_url?, enabled? }` → 403 unless the caller is in `admins`; `base_url` must parse with `new URL()` and be `https:`, else 400. Admin page lists sites (editable) and series with `last_error` or `status='down'`, grouped by site, with last error text.

- [ ] **Step 1: Write failing tests**: non-admin → 403; `base_url: 'ftp://x'` → 400; valid admin update → 200 and returns the row.
- [ ] **Step 2: Run** `npx vitest run tests/api/admin-sites.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** route and page. Hide the admin nav link for non-admins.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Manual check**: change Asura `base_url` to a new value; dashboard chapter links use the new domain.
- [ ] **Step 6: Commit** `feat: admin site config`

---

### Task 12: Deploy

- [ ] **Step 1:** Create the Supabase project, run `supabase db push`, enable the Google provider (Google Cloud OAuth client, redirect `https://<project>.supabase.co/auth/v1/callback`), insert your user id into `admins`.
- [ ] **Step 2:** Import the repo into Vercel; set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `PC_CHECKER_TOKEN`, `APP_URL`.
- [ ] **Step 3:** Add GitHub secrets for both workflows; trigger each with `workflow_dispatch`. Expected: green runs, `series.last_checked_at` updates.
- [ ] **Step 4:** Verify a Resend sending domain; send one real digest.
- [ ] **Step 5:** On your PC, create `.env.pc`, run `powershell -File checker/pc-task.ps1`; confirm the task appears in Task Scheduler and a blocked series shows the `pc` badge after it runs.
- [ ] **Step 6:** Commit any config changes `chore: deploy config`.
