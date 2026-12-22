-- Adapters: src/lib/adapters/{webtoon,tapas,manta,royalroad}.ts. To undo one: set enabled = false.
insert into sites (id, name, base_url, enabled) values
  ('webtoon', 'WEBTOON', 'https://www.webtoons.com', true),
  ('tapas', 'Tapas', 'https://tapas.io', true),
  ('manta', 'Manta', 'https://manta.net', true),
  ('royalroad', 'Royal Road', 'https://www.royalroad.com', true)
on conflict (id) do nothing;
