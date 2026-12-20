-- One row per series with what the checker needs: site URL/enabled and follower count.
-- security_invoker: callers only see what their own RLS allows (the checker uses the service role).
create view series_to_check with (security_invoker = on) as
select s.*, st.base_url, st.enabled as site_enabled,
       (select count(*) from follows f where f.series_id = s.id)::int as follower_count
from series s join sites st on st.id = s.site_id;

revoke all on series_to_check from anon, authenticated;
