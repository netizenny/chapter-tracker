import { expect, test } from 'vitest';
import { apiError } from '@/lib/api-error';

const res = (status: number, retryAfter?: string) => new Response(null, { status, headers: retryAfter ? { 'Retry-After': retryAfter } : {} });

test('API failures become plain words, never raw codes', () => {
  expect(apiError(res(401), 'x')).toBe('Your session ended. Sign in again.');
  expect(apiError(res(429, '40'), 'x')).toBe('Too many requests. Wait a minute and try again.');
  expect(apiError(res(429, '80000'), 'x')).toBe('Daily limit reached. Try again tomorrow.');
  expect(apiError(res(500), 'Could not add.')).toBe('Could not add.');
});
