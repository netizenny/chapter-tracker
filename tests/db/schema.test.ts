import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, expect, test } from 'vitest';

const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
let db: PGlite;

async function asUser<T>(uid: string, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
}

beforeEach(async () => {
  db = new PGlite();
  await db.exec(readFileSync('tests/db/supabase-stub.sql', 'utf8'));
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'));
  await db.exec(`insert into auth.users(id) values ('${A}'), ('${B}');`);
});

async function makeSeries(n: number): Promise<string[]> {
  const res = await db.query<{ id: string }>(
    `insert into series(site_id, slug, title, type)
     select 'asura', 's' || g, 'S' || g, 'manhwa' from generate_series(1, $1) g returning id`, [n]);
  return res.rows.map((r) => r.id);
}

test('seeds launch sites with mangadex and asura enabled', async () => {
  const { rows } = await db.query<{ id: string; enabled: boolean }>('select id, enabled from sites order by id');
  expect(rows).toEqual([
    { id: 'asura', enabled: true }, { id: 'chikari', enabled: false }, { id: 'mangadex', enabled: true }, { id: 'manta', enabled: true },
    { id: 'reaper', enabled: false }, { id: 'royalroad', enabled: true }, { id: 'tapas', enabled: true }, { id: 'vortex', enabled: true }, { id: 'webtoon', enabled: true },
  ]);
});

test('user A cannot see user B follows', async () => {
  const [s] = await makeSeries(1);
  await db.query('insert into follows(user_id, series_id) values ($1, $2)', [B, s]);
  const rows = await asUser(A, async () => (await db.query('select * from follows')).rows);
  expect(rows).toHaveLength(0);
  const own = await asUser(B, async () => (await db.query('select * from follows')).rows);
  expect(own).toHaveLength(1);
});

test('user cannot insert a follow for someone else', async () => {
  const [s] = await makeSeries(1);
  await expect(asUser(A, () => db.query('insert into follows(user_id, series_id) values ($1, $2)', [B, s])))
    .rejects.toThrow();
});

test('101st follow is rejected with follow_cap_reached', async () => {
  const ids = await makeSeries(101);
  await db.query(`insert into follows(user_id, series_id) select $1, unnest($2::uuid[])`, [A, ids.slice(0, 100)]);
  await expect(db.query('insert into follows(user_id, series_id) values ($1, $2)', [A, ids[100]]))
    .rejects.toThrow('follow_cap_reached');
});

test('non-admin update of sites changes nothing; admin update works', async () => {
  const n = await asUser(A, async () => (await db.query(`update sites set base_url = 'https://x.com' where id = 'asura'`)).affectedRows);
  expect(n).toBe(0);
  await db.query('insert into admins(user_id) values ($1)', [A]);
  const m = await asUser(A, async () => (await db.query(`update sites set base_url = 'https://x.com' where id = 'asura'`)).affectedRows);
  expect(m).toBe(1);
});

test('authenticated users can read series but not write them', async () => {
  await makeSeries(1);
  const rows = await asUser(A, async () => (await db.query('select * from series')).rows);
  expect(rows).toHaveLength(1);
  await expect(asUser(A, () => db.query(`insert into series(site_id, slug, title, type) values ('asura','x','X','manhwa')`)))
    .rejects.toThrow();
});

test('user_settings visible only to owner', async () => {
  await db.query('insert into user_settings(user_id) values ($1), ($2)', [A, B]);
  const rows = await asUser(A, async () => (await db.query('select user_id from user_settings')).rows);
  expect(rows).toEqual([{ user_id: A }]);
});

test('series_to_check gives follower counts and is hidden from signed-in users', async () => {
  const [s, t] = await makeSeries(2);
  await db.query('insert into follows(user_id, series_id) values ($1, $2), ($3, $2)', [A, s, B]);
  const { rows } = await db.query<{ id: string; follower_count: number; base_url: string; site_enabled: boolean }>(
    'select id, follower_count, base_url, site_enabled from series_to_check order by follower_count desc');
  expect(rows).toEqual([
    { id: s, follower_count: 2, base_url: 'https://asurascans.com', site_enabled: true },
    { id: t, follower_count: 0, base_url: 'https://asurascans.com', site_enabled: true },
  ]);
  await expect(asUser(A, () => db.query('select * from series_to_check'))).rejects.toThrow();
});

test('dashboard view: unread skips removed chapters, next chapter is the first unread, own rows only', async () => {
  const [s] = await makeSeries(1);
  await db.query(`insert into chapters(series_id, source_chapter_id, label, path, position, removed)
    values ($1,'a','Ch 1','/1',0,false), ($1,'b','Ch 2','/2',1,false), ($1,'c','Ch 3','/3',2,true), ($1,'d','Ch 4','/4',3,false)`, [s]);
  await db.query('insert into follows(user_id, series_id, last_read_position) values ($1, $3, 0), ($2, $3, null)', [A, B, s]);
  const mine = await asUser(A, async () => (await db.query('select series_id, unread, next_position, next_label, next_path, base_url from dashboard')).rows);
  expect(mine).toEqual([{ series_id: s, unread: 2, next_position: 1, next_label: 'Ch 2', next_path: '/2', base_url: 'https://asurascans.com' }]);
  const theirs = await asUser(B, async () => (await db.query<{ unread: number }>('select unread from dashboard')).rows);
  expect(theirs).toEqual([{ unread: 3 }]);
});

test('dashboard view: caught up has zero unread and no next chapter', async () => {
  const [s] = await makeSeries(1);
  await db.query(`insert into chapters(series_id, source_chapter_id, label, path, position) values ($1,'a','Ch 1','/1',0)`, [s]);
  await db.query('insert into follows(user_id, series_id, last_read_position) values ($1, $2, 0)', [A, s]);
  const rows = await asUser(A, async () => (await db.query('select unread, next_position, status, muted, notes from dashboard')).rows);
  expect(rows).toEqual([{ unread: 0, next_position: null, status: 'reading', muted: false, notes: '' }]);
});

test('follows status, muted, and notes update; user_settings supports weekly and webhook', async () => {
  const [s] = await makeSeries(1);
  await db.query('insert into follows(user_id, series_id) values ($1, $2)', [A, s]);
  await asUser(A, () => db.query(`update follows set status = 'on_hold', muted = true, notes = 'paused at arc 2' where series_id = $1`, [s]));
  const { rows } = await asUser(A, () => db.query('select status, muted, notes from follows where series_id = $1', [s]));
  expect(rows).toEqual([{ status: 'on_hold', muted: true, notes: 'paused at arc 2' }]);

  await asUser(A, () => db.query(`insert into user_settings(user_id, digest_frequency, digest_day, webhook_url) values ($1, 'weekly', 5, 'https://discord.com/api/webhooks/1/a')`, [A]));
  const settings = await asUser(A, () => db.query('select digest_frequency, digest_day, webhook_url from user_settings where user_id = $1', [A]));
  expect(settings.rows).toEqual([{ digest_frequency: 'weekly', digest_day: 5, webhook_url: 'https://discord.com/api/webhooks/1/a' }]);
});

test('authenticated users cannot forge or reset server-managed user_settings fields', async () => {
  const forgedToken = '11111111-1111-1111-1111-111111111111';
  const oldDate = '2020-01-01T00:00:00.000Z';
  const before = Date.now();
  await asUser(A, () =>
    db.query(
      `insert into user_settings(user_id, email_enabled, last_digest_at, unsubscribe_token) values ($1, true, $2, $3)`,
      [A, oldDate, forgedToken],
    ),
  );
  const { rows: [inserted] } = await db.query<{ last_digest_at: string; unsubscribe_token: string }>(
    `select last_digest_at, unsubscribe_token from user_settings where user_id = $1`,
    [A],
  );
  expect(inserted.unsubscribe_token).not.toBe(forgedToken);
  expect(new Date(inserted.last_digest_at).getTime()).toBeGreaterThanOrEqual(before - 5000);

  await asUser(A, () =>
    db.query(
      `update user_settings set last_digest_at = null, unsubscribe_token = $2 where user_id = $1`,
      [A, forgedToken],
    ),
  );
  const { rows: [afterUserUpdate] } = await db.query<{ last_digest_at: string; unsubscribe_token: string }>(
    `select last_digest_at, unsubscribe_token from user_settings where user_id = $1`,
    [A],
  );
  expect(afterUserUpdate.unsubscribe_token).toBe(inserted.unsubscribe_token);
  expect(afterUserUpdate.last_digest_at).toEqual(inserted.last_digest_at);

  await db.query(`update user_settings set last_digest_at = $2 where user_id = $1`, [A, oldDate]);
  const { rows: [afterServiceUpdate] } = await db.query<{ last_digest_at: string }>(
    `select last_digest_at from user_settings where user_id = $1`,
    [A],
  );
  expect(new Date(afterServiceUpdate.last_digest_at).toISOString()).toBe(oldDate);
});

test('purge removes only old unfollowed series and is closed to signed-in users', async () => {
  const [followed, stale, fresh] = await makeSeries(3);
  await db.query(`update series set last_checked_at = now() - interval '2 days' where id = any($1::uuid[])`, [[followed, stale]]);
  await db.query('update series set last_checked_at = now() where id = $1', [fresh]);
  await db.query('insert into follows(user_id, series_id) values ($1, $2)', [A, followed]);
  await db.query(`insert into chapters(series_id, source_chapter_id, label, path, position) values ($1,'a','Ch 1','/1',0)`, [stale]);
  await expect(asUser(A, () => db.query('select purge_unfollowed_series()'))).rejects.toThrow('permission denied');
  expect((await db.query('select purge_unfollowed_series() as n')).rows).toEqual([{ n: 1 }]);
  const left = (await db.query<{ id: string }>('select id from series')).rows.map((r) => r.id).sort();
  expect(left).toEqual([followed, fresh].sort());
  expect((await db.query('select 1 from chapters')).rows).toHaveLength(0);
});

test('turning digests back on starts from now; other saves keep the last digest time', async () => {
  const old = '2020-01-01T00:00:00.000Z';
  const last = async () => new Date((await db.query<{ t: string }>('select last_digest_at as t from user_settings where user_id = $1', [A])).rows[0].t);
  await db.query('insert into user_settings(user_id, email_enabled, last_digest_at) values ($1, true, $2)', [A, old]);
  await asUser(A, () => db.query('update user_settings set digest_hour = 9 where user_id = $1', [A]));
  expect((await last()).toISOString()).toBe(old);
  await asUser(A, () => db.query('update user_settings set email_enabled = false where user_id = $1', [A]));
  expect((await last()).toISOString()).toBe(old);
  await asUser(A, () => db.query('update user_settings set email_enabled = true where user_id = $1', [A]));
  expect(Date.now() - (await last()).getTime()).toBeLessThan(60_000);
});

test('timer.sql starts a check only in a digest hour or for instant emails', async () => {
  // Stand-ins for the Supabase extensions: schedule() keeps the command, http_post() records the call.
  await db.exec(`
    create schema cron; create schema net; create schema vault;
    create table cron.job(command text); create table net.calls(url text, headers jsonb);
    create table vault.decrypted_secrets(name text, decrypted_secret text);
    create function cron.schedule(text, text, command text) returns void language sql as 'insert into cron.job values (command)';
    create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns void language sql as 'insert into net.calls values (url, headers)';
  `);
  await db.exec(readFileSync('supabase/timer.sql', 'utf8').replace(/^create extension.*$/gm, ''));
  const { rows: [{ command }] } = await db.query<{ command: string }>('select command from cron.job');
  const calls = async (settings: string) => {
    await db.exec(`truncate net.calls; delete from user_settings;
      insert into user_settings(user_id, email_enabled, timezone, digest_hour, digest_frequency, digest_day)
      select '${A}', v.* from (select ${settings} from (select now() at time zone 'Asia/Kolkata' as k, now() at time zone 'UTC' as u) t) v;`);
    await db.exec(command);
    return (await db.query<{ headers: Record<string, string> }>('select headers from net.calls')).rows;
  };
  const hour = (t: string, plus = 0) => `((extract(hour from ${t})::int + ${plus}) % 24)`;
  const dow = (plus = 0) => `((extract(dow from k)::int + ${plus}) % 7)`;

  expect(await calls(`true, 'Asia/Kolkata', ${hour('k')}, 'daily', 0`)).toHaveLength(0); // no token stored yet
  await db.exec(`insert into vault.decrypted_secrets values ('github_actions_token', 'tok')`);
  const [call] = await calls(`true, 'Asia/Kolkata', ${hour('k')}, 'daily', 0`);
  expect(call.headers.Authorization).toBe('Bearer tok');
  expect(await calls(`true, 'Asia/Kolkata', ${hour('k', 1)}, 'daily', 0`)).toHaveLength(0);
  expect(await calls(`false, 'Asia/Kolkata', ${hour('k')}, 'daily', 0`)).toHaveLength(0);
  expect(await calls(`true, 'Asia/Kolkata', ${hour('k')}, 'weekly', ${dow()}`)).toHaveLength(1);
  expect(await calls(`true, 'Asia/Kolkata', ${hour('k')}, 'weekly', ${dow(1)}`)).toHaveLength(0);
  expect(await calls(`true, 'Asia/Kolkata', ${hour('k', 1)}, 'instant', 0`)).toHaveLength(1);
  expect(await calls(`false, 'Asia/Kolkata', ${hour('k')}, 'instant', 0`)).toHaveLength(0);
  expect(await calls(`true, 'Not/AZone', ${hour('u')}, 'daily', 0`)).toHaveLength(1);
});
