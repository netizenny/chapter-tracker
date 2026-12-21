import { expect, test } from 'vitest';
import { createRateLimiter } from '@/lib/rate-limit';

test('allows up to limit within window then blocks with Retry-After', () => {
  const rl = createRateLimiter({ limit: 2, windowMs: 10_000 });
  expect(rl.check('u1', 1000)).toEqual({ ok: true });
  expect(rl.check('u1', 2000)).toEqual({ ok: true });
  expect(rl.check('u1', 3000)).toEqual({ ok: false, retryAfterSec: 8 });
  // Separate key is independent.
  expect(rl.check('u2', 3000)).toEqual({ ok: true });
});

test('resets after window elapses', () => {
  const rl = createRateLimiter({ limit: 1, windowMs: 5_000 });
  expect(rl.check('u1', 1000)).toEqual({ ok: true });
  expect(rl.check('u1', 4000).ok).toBe(false);
  expect(rl.check('u1', 6001)).toEqual({ ok: true });
});
