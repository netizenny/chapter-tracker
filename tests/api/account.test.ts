import { beforeEach, expect, test, vi } from 'vitest';

const deleteUser = vi.fn(async () => ({ error: null }));
let user: { id: string; email: string } | null;
vi.mock('@/lib/auth', () => ({ getUser: async () => user && { user }, unauthorized: () => new Response(null, { status: 401 }) }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ auth: { admin: { deleteUser } } }) }));
import { DELETE } from '@/app/api/account/route';

const call = (body: unknown) => DELETE(new Request('https://a.test/api/account', { method: 'DELETE', body: JSON.stringify(body) }));
beforeEach(() => { deleteUser.mockClear(); user = { id: 'u1', email: 'a@b.test' }; });

test('deletes only the signed-in user, and only with their email typed', async () => {
  expect((await call({ email: 'other@b.test' })).status).toBe(400);
  expect((await call({ id: 'u2' })).status).toBe(400);
  expect(deleteUser).not.toHaveBeenCalled();
  expect((await call({ email: 'A@b.test ' })).status).toBe(204);
  expect(deleteUser).toHaveBeenCalledExactlyOnceWith('u1');
});

test('signed-out callers are rejected', async () => {
  user = null;
  expect((await call({ email: 'a@b.test' })).status).toBe(401);
  expect(deleteUser).not.toHaveBeenCalled();
});
