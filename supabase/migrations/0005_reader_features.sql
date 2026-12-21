-- Reader features: MangaDex site, follow status/mute/notes, digest frequency & webhook URL.

insert into sites (id, name, base_url, enabled)
values ('mangadex', 'MangaDex', 'https://mangadex.org', true)
on conflict (id) do nothing;

alter table follows
  add column if not exists status text not null default 'reading'
    check (status in ('reading', 'on_hold', 'completed', 'dropped')),
  add column if not exists muted boolean not null default false,
  add column if not exists notes text not null default ''
    check (char_length(notes) <= 500);

alter table user_settings
  add column if not exists digest_frequency text not null default 'daily'
    check (digest_frequency in ('daily', 'weekly')),
  add column if not exists digest_day int not null default 0
    check (digest_day between 0 and 6),
  add column if not exists webhook_url text;

-- Extend dashboard view with follow status, mute flag, and personal notes.
create or replace view dashboard with (security_invoker = on) as
select f.series_id, f.last_read_position, f.previous_read_position,
       s.title, s.cover_url, s.type, s.site_id, s.blocked_in_cloud, s.last_success_at, s.last_new_chapter_at, s.flagged,
       st.base_url,
       (select count(*) from chapters c
         where c.series_id = f.series_id and not c.removed and c.position > coalesce(f.last_read_position, -1))::int as unread,
       n.position as next_position, n.label as next_label, n.path as next_path,
       f.status, f.muted, f.notes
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
