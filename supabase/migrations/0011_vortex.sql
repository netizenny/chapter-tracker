-- Adapter: src/lib/adapters/vortex.ts. To undo: set enabled = false.
insert into sites (id, name, base_url, enabled) values
  ('vortex', 'Vortex Scans', 'https://vortexscans.org', true)
on conflict (id) do nothing;
