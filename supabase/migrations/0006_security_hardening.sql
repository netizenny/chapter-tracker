-- Prevent authenticated clients from tampering with server-managed user_settings fields.
-- Service role / postgres (used by checker/digest.ts) can still update them normally.
create or replace function protect_user_settings_server_fields() returns trigger
language plpgsql as $$
begin
  if current_user = 'authenticated' then
    if tg_op = 'INSERT' then
      new.unsubscribe_token := gen_random_uuid();
      new.last_digest_at := case when new.email_enabled then now() else null end;
    elsif tg_op = 'UPDATE' then
      new.unsubscribe_token := old.unsubscribe_token;
      if old.last_digest_at is null and new.email_enabled then
        new.last_digest_at := now();
      else
        new.last_digest_at := old.last_digest_at;
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger user_settings_protect_server_fields
  before insert or update on user_settings
  for each row execute function protect_user_settings_server_fields();
