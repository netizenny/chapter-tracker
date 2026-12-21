<div align="center">

# Chapter Tracker

**All your manhwa and novel updates, in one clean reading list.**

Track new chapters across sites, see exactly how many you haven't read, pick up where you left off in one click, and get a single daily email when new chapters drop.

[![Live App](https://img.shields.io/badge/Live_App-Open_Chapter_Tracker-black?style=for-the-badge)](https://chapter-tracker.onrender.com)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

---

## What is Chapter Tracker?

If you read manhwa or web novels across multiple sites, keeping track of which series updated — and which chapter you were actually on — gets messy fast. Too many open tabs, lost bookmarks, and endless checking for new releases.

**Chapter Tracker** gives you one calm, uncluttered dashboard for everything you're reading. Follow a series once, and the app watches for new chapters automatically, tracks your unread count, and sends you a concise daily digest only when there's actually something new to read.

---

## Features

| Feature | What it does |
|---|---|
| **Unified Library** | See every series you follow in one list, sorted with unread updates up top and caught-up titles tucked cleanly underneath. |
| **Accurate Unread Counts** | Counts real chapter entries — so `12.5`, side stories, and season resets are always tracked reliably. |
| **One-Click Reading + Undo** | Click any chapter to jump straight to the source site and mark it (and everything before it) as read. Misclicked? Hit **Undo** from the toast. |
| **Cross-Site Search** | Search supported sites at once, add new series in a click, and choose whether to start caught up or from the beginning. |
| **Daily Email Digest** | Optional email summary delivered once a day at your chosen local time — and only sent when new chapters have come out. |
| **Built-In Site Status** | Clear status badges let you know if a source is checking normally, temporarily down, using PC fallback, or had a chapter removed. |
| **Clean & Mobile-Ready** | Dark, distraction-free interface designed to work smoothly on desktop and phone (installable as a web app). |

---

## Supported Sites

| Site | Status | Notes |
|---|---|---|
| **Asura Scans** (`asurascans.com`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Tracks free releases automatically |
| **chikari.moe** (`chikari.moe`) | ![Live](https://img.shields.io/badge/Live-3ECF8E?style=flat-square) | Supports English manhwa & novel chapters |
| **Reaper Scans** (`reaperscans.com`) | ![Planned](https://img.shields.io/badge/Planned-6b7280?style=flat-square) | Awaiting a working domain & adapter |

---

## How Readers Use It

1. **Create an account** — Sign up with email and password and confirm with a 6-digit code.
2. **Search & follow** — Find any manhwa or novel across supported sites and add it to your library.
3. **Read & stay caught up** — Open your next unread chapter straight from the dashboard, or let the optional daily email tell you when something new arrives.

> **Heads up:** The live demo runs on Render's free tier, so the very first visit after an idle period can take ~50 seconds to wake up.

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
- **Site Adapters (`src/lib/adapters/`)**: Modular adapters (`asura.ts`, `chikari.ts`) registered in `index.ts`. Polite per-host rate limiting and Cloudflare challenge detection live in `http.ts`.
- **Cloud Checker (`checker/run.ts --mode=cloud`)**: Runs every 2 hours via GitHub Actions (`.github/workflows/check.yml`). Series blocked by Cloudflare automatically move to PC fallback and are retried daily (00:00–02:00 UTC).
- **Daily Digest (`checker/digest.ts`)**: Runs hourly via GitHub Actions (`.github/workflows/digest.yml`) and sends emails through Resend at or after each user's configured local hour.
- **PC Fallback (`checker/pc-task.ps1`)**: Optional Windows Scheduled Task that fetches cloud-blocked series from your PC using only `PC_CHECKER_TOKEN` (no database service key).

### Deploying Your Own Instance

1. **Supabase** — Create a project and apply `supabase/migrations/*` in order (`supabase db push` or via the SQL Editor).
2. **Auth & SMTP** — In Supabase → Authentication → Sign In / Providers, enable **Email** with email confirmation and minimum password length 8. Update the "Confirm signup" and "Reset password" email templates to display `{{ .Token }}`. Set Site URL to your app URL. For delivering emails outside your Supabase org, configure Resend SMTP (`smtp.resend.com`, port `465`, user `resend`, API key as password).
3. **Admin access** — Sign up once, then run:
   ```sql
   insert into admins(user_id) select id from auth.users where email = '<your-email>';
   ```
4. **Render** — Create a web service with build command `npm ci && npm run build` and start command `npm start`. Set environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `APP_URL` (e.g. `https://chapter-tracker.onrender.com`)
   - `PC_CHECKER_TOKEN` (random string ≥32 chars, e.g. `openssl rand -hex 24`)
5. **GitHub Actions secrets** — Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, and `APP_URL`, then trigger both workflows once manually.
   - Public repos pause scheduled workflows after 60 days without commits.
   - Private repos count workflow runs against the monthly free Actions minutes quota.
6. **Resend** — Verify your sending domain and set `RESEND_FROM` to an address on that domain.
7. **PC fallback (optional)** — Create `.env.pc` in the repo root with `APP_URL` and `PC_CHECKER_TOKEN`, then run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File checker/pc-task.ps1
   ```

### Adding a New Site

1. Create an adapter in `src/lib/adapters/<site>.ts` implementing `search` and `fetchSeries` (see `asura.ts`).
2. Register it in `src/lib/adapters/index.ts`.
3. Enable the site on the **Admin** page (or via a SQL migration).

</details>
