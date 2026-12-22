-- Turning digests back on starts counting from now, not from the last digest before they were turned off.
-- Same trigger function as 0006_security_hardening.sql, with that one case added.
create or replace function protect_user_settings_server_fields() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.unsubscribe_token := gen_random_uuid();
      new.last_digest_at := case when new.email_enabled then now() else null end;
    elsif tg_op = 'UPDATE' then
      new.unsubscribe_token := old.unsubscribe_token;
      if new.email_enabled and (old.last_digest_at is null or not old.email_enabled) then
        new.last_digest_at := now();
      else
        new.last_digest_at := old.last_digest_at;
      end if;
    end if;
  end if;
  return new;
end $$;
