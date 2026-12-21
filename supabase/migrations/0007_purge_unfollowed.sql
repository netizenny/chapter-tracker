-- Removes series nobody follows (chapters cascade) so follow/unfollow churn cannot fill the database.
-- Following a series last checked over 3 hours ago re-checks it first, so a 1-day-old row is never mid-follow.
create function purge_unfollowed_series() returns int
language sql security definer set search_path = public as $$
  with gone as (
    delete from series s
    where s.last_checked_at < now() - interval '1 day'
      and not exists (select 1 from follows f where f.series_id = s.id)
    returning 1
  )
  select count(*)::int from gone
$$;

revoke execute on function purge_unfollowed_series() from public, anon, authenticated;
grant execute on function purge_unfollowed_series() to service_role;
