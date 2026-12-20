# Manhwa & Novel Update Tracker — Spec

## Problem
Series (manhwa and web novels) update on irregular days across different sites. Checking each site by hand is tedious. Goal: one place that shows which followed series have new chapters and how many are unread, plus an optional daily email.

## Users
- Open signup, Google sign-in only (no passwords stored; Google emails count as verified).
- Each user has their own follow list, read progress, and email settings.
- One admin (owner) manages site adapters and domains.

## Sources (launch)
| Site | Type | Notes |
|---|---|---|
| Asura Scans | manhwa | Domain changes often. Cloudflare likely. |
| Reaper Scans | manhwa | Cloudflare likely. |
| chikari.moe | TBD | **Confirm exact domain and whether it is manhwa or novel.** |

- Novel sites were named as a category but no specific novel site is listed yet. Add adapters later (e.g. Royal Road, ScribbleHub).
- One adapter per site. Interface:
  - `search(title) -> [{ title, url, cover, type }]`
  - `fetchSeries(url) -> { title, cover, chapters: [{ id, label, url, publishedAt? }] }` (chapters oldest → newest)
- Site domain stored in one config row per adapter (`sites.base_url`). Admin edits it when a site moves; all series on that site keep working.

## Core concepts
- **Shared catalog:** a `series` row exists once per (site, series slug). Checked once no matter how many users follow it.
- **One source per series** for each follow. No multi-source merging.
- **Unread count = number of chapter entries after the user's last-read entry**, in list order. Chapter labels (12.5, side stories, "S2 Ch1", volumes) are never parsed for math.

## Features

### 1. Add series (search by title)
- Search box queries all enabled adapters in parallel; results grouped by site with cover, title, type.
- Pick a result → follows it. Read position defaults to "caught up" (latest chapter), with an option to set a starting chapter.
- Cap: **100 followed series per user**.

### 2. Dashboard
- Two sections:
  1. **New for you** — series with unread > 0, newest update first. Cover, title, site, unread badge, "Continue" button (next unread chapter).
  2. **Caught up** — collapsed by default.
- Tabs/filter: All / Manhwa / Novel.
- Status badges per series: `source down`, `checked by PC fallback`, `last checked X ago`.
- Responsive: works well on both phone and desktop. Installable PWA.

### 3. Click-through read tracking
- Clicking any chapter link (or Continue) opens the chapter on the source site in a new tab and marks **that chapter and everything before it** as read.
- Toast with **Undo** (restores previous read position). Also a per-series "set read position" control for fixing mistakes later.

### 4. Update checker
- GitHub Actions cron runs on a fixed schedule (start: every 2 hours) and checks every followed series once.
- Per series: fetch chapter list, store new chapters, update `last_checked_at`, `last_new_chapter_at`, status.
- Be polite: per-site concurrency limit, small delay between requests, realistic User-Agent, stop a site's batch on repeated 403/429.
- Series with zero followers are not checked.

### 5. PC fallback checker
- When a site blocks the cloud checker (Cloudflare 403/challenge), the series is flagged `blocked_in_cloud`.
- A small script on the owner's PC (only the owner's PC) runs on a schedule while the PC is on, checks all `blocked_in_cloud` series for everyone, and pushes results to the API with a secret token.
- If neither checker has succeeded for 24h, show `source down` badge.

### 6. Daily digest email (optional)
- Each user picks: email on/off and digest time (their time zone).
- Hourly job sends digests to users whose time matches. Lists series with new chapters since last digest, with links. **Skipped if nothing new.**
- Sent via Resend to the user's Google-verified email. Unsubscribe link in every email.

### 7. Admin
- Edit site base URLs, enable/disable adapters.
- View failing series and last error per site.

## Stack
- **Web:** Next.js on Vercel (free tier).
- **DB + auth:** Supabase (Postgres, Google OAuth, row-level security so users only see their own follows/progress).
- **Checker:** GitHub Actions cron calling a checker script (Node). Writes with the Supabase service key stored as a GitHub secret.
- **PC fallback:** same Node checker script, run by Windows Task Scheduler, posting to an authenticated API route.
- **Email:** Resend free tier.

## Data model (draft)
- `sites(id, name, base_url, enabled)`
- `series(id, site_id, slug, title, cover_url, type, status, blocked_in_cloud, last_checked_at, last_new_chapter_at, last_error)`
- `chapters(id, series_id, source_chapter_id, label, url, position, published_at, discovered_at)` — `position` is list order.
- `follows(user_id, series_id, last_read_chapter_id, previous_read_chapter_id, created_at)` — `previous_*` powers Undo.
- `user_settings(user_id, email_enabled, digest_hour, timezone, last_digest_at)`

## Edge cases
- Site re-numbers or deletes chapters: match by `source_chapter_id`/URL; if user's last-read chapter vanishes, keep position by `position` and flag the series.
- Site moves domain: admin updates `base_url`; stored chapter URLs are rebuilt from base_url + path.
- Series removed from site: mark `source down`; user can unfollow. (Re-link with kept progress is out of scope for v1.)
- First check of a new series must not trigger a digest for its whole back catalog.
- Search returns nothing on a blocked site in the cloud: show "site unavailable, try later" for that site.

## Out of scope (v1)
- Multiple sources per series, auto-picking fastest site.
- Browser extension read tracking.
- Push/Discord notifications.
- Reading chapters inside the app.

## Open questions
1. Exact domain and type of "chikari moe".
2. Which novel sites to support, if any, at launch.
3. Legal/ToS: scanlation sites may forbid scraping; keep request rates low and do not rehost content (links only).
