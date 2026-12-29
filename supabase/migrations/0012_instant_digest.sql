-- Allow 'instant' emails: sent after every check that finds a new chapter, instead of at a set hour.
alter table user_settings drop constraint user_settings_digest_frequency_check;
alter table user_settings add constraint user_settings_digest_frequency_check
  check (digest_frequency in ('instant', 'daily', 'weekly'));
