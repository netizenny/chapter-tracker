import { beforeEach, expect, test, vi } from 'vitest';

let isAdmin = false;
const updates: unknown[] = [];
const fakeSupabase = {
  from: (table: string) => ({
    select: () => ({ maybeSingle: async () => ({ data: table === 'admins' && isAdmin ? { user_id: 'u' } : null, error: null }) }),
    update: (patch: unknown) => ({
      eq: () => ({ select: () => ({ single: async () => { updates.push(patch); return { data: { id: 'asura', ...(patch as object) }, error: null }; } }) }),
    }),
  }),
};
vi.mock('@/lib/auth', () => ({
  getUser: async () => ({ supabase: fakeSupabase, user: { id: 'u' } }),
  unauthorized: () => new Response(null, { status: 401 }),
}));
const { PATCH } = await import('@/app/api/admin/sites/route');
const req = (body: unknown) => new Request('http://app.test/api/admin/sites', { method: 'PATCH', body: JSON.stringify(body) });

beforeEach(() => { isAdmin = false; updates.length = 0; });

test('non-admin gets 403 and nothing is written', async () => {
  expect((await PATCH(req({ id: 'asura', enabled: false }))).status).toBe(403);
  expect(updates).toHaveLength(0);
});

test('base_url must be a public https url', async () => {
  isAdmin = true;
  expect((await PATCH(req({ id: 'asura', base_url: 'ftp://x' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'not a url' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://localhost' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://127.0.0.1' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://169.254.169.254' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://192.168.1.1' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://10.0.0.1' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura', base_url: 'https://[::1]' }))).status).toBe(400);
  expect((await PATCH(req({ id: 'asura' }))).status).toBe(400);
});

test('admin update returns the row and stores the origin only', async () => {
  isAdmin = true;
  const res = await PATCH(req({ id: 'asura', base_url: 'https://new.example.com/some/path', enabled: true }));
  expect(res.status).toBe(200);
  expect(updates).toEqual([{ base_url: 'https://new.example.com', enabled: true }]);
  expect((await res.json()).base_url).toBe('https://new.example.com');
});
