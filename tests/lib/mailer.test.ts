import { expect, test } from 'vitest';
import { createMailer } from '@/lib/mailer';

test('prefers Gmail SMTP when GMAIL_USER and GMAIL_APP_PASSWORD are set', () => {
  const m = createMailer({
    GMAIL_USER: 'sender@gmail.com',
    GMAIL_APP_PASSWORD: 'app-password',
    RESEND_API_KEY: 're_123',
    RESEND_FROM: 'Chapter Tracker <onboarding@resend.dev>',
  });
  expect(m?.provider).toBe('gmail');
});

test('falls back to Resend when Gmail is not configured', () => {
  const m = createMailer({
    RESEND_API_KEY: 're_123',
    RESEND_FROM: 'Chapter Tracker <onboarding@resend.dev>',
  });
  expect(m?.provider).toBe('resend');
});

test('returns null when no mail provider is configured', () => {
  expect(createMailer({})).toBeNull();
  expect(createMailer({ GMAIL_USER: 'only-user@gmail.com' })).toBeNull();
});
