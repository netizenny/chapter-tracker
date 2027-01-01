<div align="center">

# Chapter Tracker

**All your manhwa and novel updates, in one clean reading list.**

Track new chapters across sites, see exactly how many you haven't read, pick up where you left off in one click, and get an email when new chapters drop: as soon as they are out, daily or weekly.

[![Live App](https://img.shields.io/badge/Live_App-Open_Chapter_Tracker-black?style=for-the-badge)](https://chapter-tracker.onrender.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

---

## What is Chapter Tracker?

If you read manhwa or web novels across multiple sites, keeping track of which series updated — and which chapter you were actually on — gets messy fast. Too many open tabs, lost bookmarks, and endless checking for new releases.

**Chapter Tracker** gives you one calm, uncluttered dashboard for everything you're reading. Follow a series by title or by pasting its link, and the app watches for new chapters automatically, tracks your unread count, lets you organize your library into shelves, and notifies you only when there's actually something new to read.

---

## Features

| Feature | What it does |
|---|---|
| **Unified Library & Filters** | See every series in one list, with unread updates up top, caught-up titles below, and paused/finished titles tucked into their own shelf. Filter by type, site, or title, and sort by latest update, most unread, or A–Z. |
| **Accurate Unread Counts** | Counts real chapter entries — so `12.5`, side stories, and season resets are always tracked reliably. |
| **One-Click Reading + Undo** | Click any chapter to jump straight to the source site and mark it (and everything before it) as read. Misclicked? Hit **Undo** from the toast. |
| **Start Anywhere** | Already partway through? Choose **Pick a chapter** when you follow, or set **Last read** on the series page at any time. |
| **Reading Status, Mute & Notes** | Mark titles as **Reading**, **On hold**, **Completed**, or **Dropped**, mute individual series from digests, and save personal notes on where you left off. |
| **Cross-Site Search & Paste URL** | Search supported sites at once, see what you're already following, or paste a direct series link to follow it in one click. |
| **Chapter List Tools** | On any series page: trigger a manual **Check now**, filter chapters by name, toggle **Unread only**, switch **Newest / Oldest**, and **Jump to last read**. |
| **Instant, Daily or Weekly Emails & Webhooks** | Get an email soon after a chapter is out, or a daily or weekly digest at your preferred local time, and optionally send updates straight to a Discord or Slack webhook. |
| **Library Backup (Export / Import)** | Export your followed series, statuses, mutes, and notes as JSON anytime — or restore them from a backup file. |
| **Built-In Site Status** | Clear badges let you know if a source is checking normally, temporarily down, using PC fallback, or had a chapter removed. |
| **Clean & Mobile-Ready (PWA)** | Dark, distraction-free interface with install support on phone and desktop. |

---

## Supported Sites

| Site | Status | Notes |
|---|---|---|
| **Asura Scans** (`asurascans.com`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Tracks free releases automatically |
| **chikari.moe** (`chikari.moe`) | ![Off](https://img.shields.io/badge/Off-6b7280?style=flat-square) | Adapter works, but the site blocks our cloud host (403) |
| **MangaDex** (`mangadex.org`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Official JSON API with duplicate release deduplication |
| **WEBTOON** (`webtoons.com`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Originals and CANVAS, English. Title search uses its sitemap |
| **Tapas** (`tapas.io`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Comics and novels. Title search uses its sitemap. Counts locked episodes |
| **Manta** (`manta.net`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Comics and novels. Title search uses its sitemap. Counts locked episodes |
| **Royal Road** (`royalroad.com`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Novels. Add by link. RSS feed, so only the newest 10 chapters are known at first |
| **Vortex Scans** (`vortexscans.org`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Comics and novels. Title search uses its sitemap. Counts locked chapters |
| **Reaper Scans** (`reaperscans.com`) | ![Planned](https://img.shields.io/badge/Planned-6b7280?style=flat-square) | Awaiting a working domain & adapter |

---

## How Readers Use It

1. **Create an account** — Sign up with email and password and confirm with a 6-digit code.
2. **Search or paste a link** — Find any manhwa or novel across supported sites (or paste a series URL directly).
3. **Read & stay caught up** — Open your next unread chapter straight from the dashboard, organize paused titles, or let instant emails, daily/weekly digests and webhooks notify you.

> **Heads up:** The live demo runs on Render's free tier, so the very first visit after an idle period can take ~50 seconds to wake up. (Self-hosters looking for instant wake-ups can also deploy the Next.js app to Vercel Hobby while keeping Supabase + GitHub Actions.)

---

<details>
<summary><strong>For Developers & Self-Hosting</strong></summary>

### Local Development

```bash
npm install
npm test          # Vitest; DB tests run on in-memory PGlite
npm run lint
npm run build
npm run dev
```

### Architecture Overview

- **Web App (`src/app/`, `src/components/`)**: Next.js App Router with Supabase Auth, Row Level Security (RLS), and `security_invoker` views (`dashboard`, `series_to_check`).
- **Site Adapters (`src/lib/adapters/`)**: Modular adapters (one file per site) registered in `index.ts`, plus URL auto-detection in `parse-url.ts`. Polite per-host rate limiting and Cloudflare challenge detection live in `http.ts`.
- **Cloud Checker (`checker/run.ts --mode=cloud`)**: Scheduled every 2 hours via GitHub Actions (`.github/workflows/check.yml`); GitHub often starts scheduled runs hours late. Checks the least recently checked series first and removes series nobody has followed for a day. Supports optional `ADMIN_ALERT_EMAIL` failure alerts via Gmail SMTP or Resend when a site fails repeatedly with zero successes.
- **Digest & Webhooks (`checker/digest.ts`)**: Runs after every chapter check, and hourly, via GitHub Actions (`.github/workflows/digest.yml`); a digest missed because of a late run goes out on the next one. Run the workflow by hand with `send_test` to email `ADMIN_ALERT_EMAIL` a test. Sends instant, daily or weekly emails via Gmail SMTP or Resend and optional Discord/Slack webhook notifications.
- **PC Fallback (`checker/pc-task.ps1`)**: Optional Windows Scheduled Task that fetches cloud-blocked series from your PC using only `PC_CHECKER_TOKEN` (no database service key).

### Deploying Your Own Instance

1. **Supabase** — Create a project and apply `supabase/migrations/*` in order (`supabase db push` or via the SQL Editor).
2. **Auth & SMTP** — In Supabase → Authentication → Sign In / Providers, enable **Email** with email confirmation and minimum password length 8. Update the "Confirm signup" and "Reset password" email templates to display `{{ .Token }}`. Set Site URL to your app URL. For delivering emails outside your Supabase org, configure Resend SMTP (`smtp.resend.com`, port `465`, user `resend`, API key as password).
3. **Admin access** — Sign up once, then run:
   ```sql
   insert into admins(user_id) select id from auth.users where email = '<your-email>';
   ```
4. **Hosting (Render or Vercel)** — Build command `npm ci && npm run build`, start command `npm start`. Set environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `APP_URL` (e.g. `https://chapter-tracker.onrender.com`)
   - `PC_CHECKER_TOKEN` (random string ≥32 chars, e.g. `openssl rand -hex 24`)
   - `INVITE_CODE` *(optional)* — require an invite code to sign up on `/login` (checked server-side in `POST /api/signup` with rate limiting). For strict invite-only access, also enforce it at the Supabase layer (e.g. a Supabase Before User Created Auth Hook), since Supabase's anon key is public.
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` *(optional, recommended for public sites)* — Cloudflare Turnstile CAPTCHA on `/login`. Deploy with the site key first, then enable CAPTCHA with the secret key in Supabase → Authentication → Bot and Abuse Protection. The other way round locks everyone out.
5. **GitHub Actions secrets** — Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL`, and optional `ADMIN_ALERT_EMAIL`, plus either:
   - **Gmail SMTP (free, no domain needed):** `GMAIL_USER`, `GMAIL_APP_PASSWORD` (Google App Password with 2-Step Verification), and optional `MAIL_FROM`.
   - **Resend (optional alternative):** `RESEND_API_KEY` and `RESEND_FROM` (requires a verified domain to email other accounts).
   - For public multi-user deployments, prefer a dedicated sending account or verified Resend domain over a personal Gmail account to avoid exposing your personal address and hitting Gmail's ~500/day sending limit.
6. **Email auth (Supabase SMTP)** — For sending signup confirmation codes to other users, configure custom SMTP in Supabase using either Gmail (`smtp.gmail.com`, port `465`, user = your Gmail, password = your App Password) or Resend (`smtp.resend.com`, port `465`, user `resend`, password = your Resend API key).
7. **On-time emails (optional)** — GitHub starts scheduled runs hours late. A Supabase timer can start the check at each reader's digest hour instead, and every 15 minutes while anybody uses instant emails (without the timer, those wait for GitHub's schedule):
   - Create a GitHub fine-grained token for this repository only, with the **Actions: Read and write** permission.
   - Save it in Supabase Vault with the name `github_actions_token`.
   - Set your repository in the URL in `supabase/timer.sql`, then run that file in the SQL Editor.
8. **PC fallback (optional)** — Create `.env.pc` in the repo root with `APP_URL` and `PC_CHECKER_TOKEN`, then run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File checker/pc-task.ps1
   ```

### Adding a New Site

1. Create an adapter in `src/lib/adapters/<site>.ts` implementing `search` and `fetchSeries` (see `asura.ts` or `mangadex.ts`).
2. Register it in `src/lib/adapters/index.ts` and add its URL matcher in `src/lib/adapters/parse-url.ts`.
3. Enable the site on the **Admin** page (or via a SQL migration).

</details>
