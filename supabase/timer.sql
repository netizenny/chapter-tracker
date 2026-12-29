-- Optional. Starts the check-updates workflow on time, because GitHub starts scheduled runs hours late.
-- The digest workflow runs when the check finishes, and emails only people who have new chapters.
-- Run in the Supabase SQL Editor; running it again replaces the old timer. Needs migration 0012. Not a migration: it needs a GitHub token (README, "On-time emails").
-- To undo: select cron.unschedule('digest-hour-check');
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Every 15 minutes, but it calls GitHub only when somebody wants instant emails or it is somebody's digest hour. An unknown time zone counts as UTC, as in digest.ts.
select cron.schedule('digest-hour-check', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://api.github.com/repos/netizenny/chapter-tracker/actions/workflows/check.yml/dispatches',
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || t.decrypted_secret,
      'Accept', 'application/vnd.github+json',
      'Content-Type', 'application/json',
      'User-Agent', 'ChapterTracker'),
    timeout_milliseconds := 10000)
  from vault.decrypted_secrets t
  where t.name = 'github_actions_token' and exists (
    select 1 from public.user_settings s
    left join pg_timezone_names z on z.name = s.timezone
    cross join lateral (select now() at time zone coalesce(z.name, 'UTC') as here) l
    where s.email_enabled and (s.digest_frequency = 'instant'
      or s.digest_hour = extract(hour from l.here)
        and (s.digest_frequency = 'daily' or s.digest_day = extract(dow from l.here))))
$job$);
