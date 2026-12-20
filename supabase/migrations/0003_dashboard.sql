-- Per-user dashboard rows. security_invoker: follows RLS limits it to the caller's own follows.
-- Unread = chapter entries after the last-read position, removed ones excluded (same rule as src/lib/progress.ts).
create view dashboard with (security_invoker = on) as
select f.series_id, f.last_read_position, f.previous_read_position,
       s.title, s.cover_url, s.type, s.site_id, s.blocked_in_cloud, s.last_success_at, s.last_new_chapter_at, s.flagged,
       st.base_url,
       (select count(*) from chapters c
         where c.series_id = f.series_id and not c.removed and c.position > coalesce(f.last_read_position, -1))::int as unread,
       n.position as next_position, n.label as next_label, n.path as next_path
from follows f
join series s on s.id = f.series_id
join sites st on st.id = s.site_id
left join lateral (
  select c.position, c.label, c.path from chapters c
  where c.series_id = f.series_id and not c.removed and c.position > coalesce(f.last_read_position, -1)
  order by c.position limit 1
) n on true;

revoke all on dashboard from anon;
grant select on dashboard to authenticated;
