# Chapter Tracker

One list of the manhwa and novels you follow across sites: which have new chapters, how many you haven't read, and an optional daily email. Spec: `.plans/manhwa-novel-tracker-spec.md`. Plan: `.plans/manhwa-novel-tracker-plan.md`.

## Sites

| Site | Status |
|---|---|
| Asura Scans (`asurascans.com`) | Working (uses its JSON API) |
| Reaper Scans | Disabled: `reaperscans.com` was unreachable in Dec 2026. Needs a working domain and an adapter. |
| chikari.moe | Disabled: type and API not confirmed. Needs an adapter. |

A new site needs an adapter in `src/lib/adapters/` (see `asura.ts`). Then register it in `index.ts` and enable the site on the Admin page.

## Develop

```
npm install
npm test          # vitest; DB tests run on PGlite (in-memory Postgres)
npm run dev
```

## Deploy

1. **Supabase.** Create a project, then apply `supabase/migrations/*` in order (`supabase db push`, or paste them into the SQL editor).
2. **Email + password sign-in.** In Supabase, open Authentication, then Sign In / Providers. Turn **Email** on, with "Confirm email" on and a minimum password length of 8. Under Emails, Templates, change "Confirm signup" and "Reset password" to show the 6-digit code `{{ .Token }}` instead of a link. Under URL Configuration, set the Site URL to `https://chapter-tracker.onrender.com`. Supabase's built-in email only reaches members of your Supabase org, about 2 an hour. For anyone else to get codes, set up custom SMTP with Resend: Authentication, Emails, SMTP Settings, using host `smtp.resend.com`, port `465`, user `resend` and your Resend API key as the password.
3. **Make yourself admin.** Create your account on the site once, then run `insert into admins(user_id) select id from auth.users where email = '<you>';`
4. **Render.** The web service `chapter-tracker` already exists at https://chapter-tracker.onrender.com. It is on the free plan, builds with `npm ci && npm run build` and starts with `npm start`. In its Environment tab, set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL=https://chapter-tracker.onrender.com`, and `PC_CHECKER_TOKEN`. The token is a random string of at least 32 characters, for example `openssl rand -hex 24`. Then redeploy: `NEXT_PUBLIC_*` values are baked in at build time. The free plan sleeps when idle, so the first visit after a quiet spell takes about 50 seconds.
5. **GitHub Actions secrets.** Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, and `APP_URL`. Run both workflows once by hand (Actions, then Run workflow).
   - On a **public** repo, GitHub turns scheduled workflows off after 60 days with no commits. Re-enable them in the Actions tab, or push something now and then.
   - On a **private** repo, the hourly digest and 2-hourly check use part of the 2,000 free minutes a month. Check the usage after the first week.
6. **Resend.** Verify a sending domain, then set `RESEND_FROM` to an address on it.
7. **PC fallback (optional).** This is for sites that block GitHub's servers. Create `.env.pc` in the repo folder on your PC:
   ```
   APP_URL=https://<your-app>
   PC_CHECKER_TOKEN=<same token as Vercel>
   ```
   Then run `powershell -ExecutionPolicy Bypass -File checker/pc-task.ps1` once. It checks blocked series every 2 hours while you are logged in.

## How it works

- `checker/run.ts --mode=cloud` runs every 2 hours. It fetches each followed series through its site adapter and stores new chapters. A Cloudflare block (403 or a challenge page) moves the series to the PC checker. The cloud checker retries blocked series on the first run of each UTC day.
- The unread count is the number of chapter entries after the last one you read. Chapter numbers are never parsed. Chapters found on a series' first check are "backfill" and never go into an email.
- `checker/digest.ts` runs hourly. It emails each user once per local day, at or after their chosen hour, and only when they have new chapters.
