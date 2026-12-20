-- Sites, shared series catalog, chapters, per-user follows and settings.

create table sites (
  id text primary key,
  name text not null,
  base_url text not null,
  enabled boolean not null default true
);

create table series (
  id uuid primary key default gen_random_uuid(),
  site_id text not null references sites(id),
  slug text not null,
  title text not null,
  cover_url text,
  type text not null check (type in ('manhwa', 'novel')),
  blocked_in_cloud boolean not null default false,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_new_chapter_at timestamptz,
  last_error text,
  flagged boolean not null default false,
  unique (site_id, slug)
);

create table chapters (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references series(id) on delete cascade,
  source_chapter_id text not null,
  label text not null,
  path text not null,
  position int not null,
  published_at timestamptz,
  discovered_at timestamptz not null default now(),
  is_backfill boolean not null default false,
  removed boolean not null default false,
  unique (series_id, source_chapter_id)
);
create index chapters_series_position on chapters(series_id, position);

create table follows (
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid not null references series(id) on delete cascade,
  last_read_position int,
  previous_read_position int,
  created_at timestamptz not null default now(),
  primary key (user_id, series_id)
);
create index follows_series on follows(series_id);

create table user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_enabled boolean not null default false,
  digest_hour int not null default 21 check (digest_hour between 0 and 23),
  timezone text not null default 'UTC',
  last_digest_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid() unique
);

create table admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- Follow cap: 100 series per user, enforced here so no client can bypass it.
create function enforce_follow_cap() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from follows where user_id = new.user_id) >= 100 then
    raise exception 'follow_cap_reached';
  end if;
  return new;
end $$;
create trigger follows_cap before insert on follows
  for each row execute function enforce_follow_cap();

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid())
$$;

alter table sites enable row level security;
alter table series enable row level security;
alter table chapters enable row level security;
alter table follows enable row level security;
alter table user_settings enable row level security;
alter table admins enable row level security;

create policy sites_read on sites for select to authenticated using (true);
create policy sites_admin_update on sites for update to authenticated using (is_admin()) with check (is_admin());
create policy series_read on series for select to authenticated using (true);
create policy chapters_read on chapters for select to authenticated using (true);
create policy follows_own on follows for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy settings_own on user_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy admins_self on admins for select to authenticated using (user_id = auth.uid());

-- shortcut: reaperscans.com unreachable (Dec 2026) and chikari.moe type unconfirmed; both stay disabled until their adapters exist.
insert into sites (id, name, base_url, enabled) values
  ('asura', 'Asura Scans', 'https://asurascans.com', true),
  ('reaper', 'Reaper Scans', 'https://reaperscans.com', false),
  ('chikari', 'chikari.moe', 'https://chikari.moe', false);
