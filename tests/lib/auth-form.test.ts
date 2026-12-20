import { expect, test } from 'vitest';
import { checkCode, checkCredentials } from '@/lib/auth-form';

test('credentials need a plausible email and an 8+ character password', () => {
  expect(checkCredentials('a@b.co', '12345678')).toBeNull();
  expect(checkCredentials('  A@B.co ', '12345678')).toBeNull();
  expect(checkCredentials('not-an-email', '12345678')).toMatch(/email/i);
  expect(checkCredentials('a@b.co', '1234567')).toMatch(/8 characters/);
});

test('codes are 6 digits, spaces ignored', () => {
  expect(checkCode('123 456')).toBe('123456');
  expect(checkCode('12345')).toBeNull();
  expect(checkCode('abcdef')).toBeNull();
});
