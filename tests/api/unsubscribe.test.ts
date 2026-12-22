import { beforeEach, expect, test, vi } from 'vitest';

const eq = vi.fn(async () => ({ error: null as { message: string } | null }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ from: () => ({ update: () => ({ eq }) }) }) }));
import { POST } from '@/app/unsubscribe/route';

const TOKEN = '11111111-1111-1111-1111-111111111111';
const call = (token: string) => POST(new Request(`https://a.test/unsubscribe?token=${token}`, { method: 'POST' }));
beforeEach(() => { eq.mockClear(); });

test('unsubscribes by token', async () => {
  const res = await call(TOKEN);
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('You are unsubscribed');
  expect(eq).toHaveBeenCalledExactlyOnceWith('unsubscribe_token', TOKEN);
});

test('a failed update is not reported as done', async () => {
  vi.spyOn(console, 'error').mockImplementationOnce(() => {});
  eq.mockResolvedValueOnce({ error: { message: 'down' } });
  const res = await call(TOKEN);
  expect(res.status).toBe(500);
  expect(await res.text()).toContain('still subscribed');
});
