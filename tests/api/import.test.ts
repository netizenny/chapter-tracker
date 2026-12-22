import { expect, test, vi } from 'vitest';

const update = vi.fn();
const chain = { eq: () => chain, then: (r: (v: unknown) => void) => r({ error: null }) } as { eq: () => unknown; then: unknown };
const supabase = { from: () => ({ update: (p: unknown) => { update(p); return chain; } }) };
vi.mock('@/lib/auth', () => ({ getUser: async () => ({ user: { id: 'u1' }, supabase }), unauthorized: () => new Response(null, { status: 401 }) }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }));
vi.mock('@/lib/follow-db', () => ({ supabaseFollowDb: () => ({}) }));
vi.mock('@/lib/follow', () => ({
  followSeries: async (_db: unknown, _user: string, i: { slug: string }) =>
    i.slug === 'followed' ? { ok: true, seriesId: 's1' } : { ok: false, status: 409, error: 'follow_cap_reached' },
}));
import { POST } from '@/app/api/import/route';

test('at the follow cap, notes of series already followed are still restored', async () => {
  const item = (slug: string) => ({ site_id: 'asura', slug, type: 'manhwa', status: 'on_hold', muted: true, notes: 'arc 2' });
  const res = await POST(new Request('https://a.test/api/import', { method: 'POST', body: JSON.stringify({ follows: [item('not-followed'), item('followed')] }) }));
  expect(await res.json()).toEqual({ imported: 1, skipped: 0, errors: ['asura/not-followed: follow_cap_reached'] });
  expect(update).toHaveBeenCalledExactlyOnceWith({ status: 'on_hold', muted: true, notes: 'arc 2' });
});
