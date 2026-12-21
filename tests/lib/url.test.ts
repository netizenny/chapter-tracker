import { expect, test } from 'vitest';
import { isSafePublicHttpsUrl, isSafeWebhookUrl, sanitizeHttpsUrl } from '@/lib/url';

test('allows normal public https URLs', () => {
  expect(isSafePublicHttpsUrl('https://asurascans.com')).toBe(true);
  expect(isSafePublicHttpsUrl('https://cdn.example.com/covers/1.webp')).toBe(true);
  expect(isSafePublicHttpsUrl('https://asura.test/path')).toBe(true);
  expect(isSafePublicHttpsUrl('https://c/x.webp')).toBe(true);
});

test('rejects non-https, invalid, and credentialed URLs', () => {
  expect(isSafePublicHttpsUrl('http://example.com')).toBe(false);
  expect(isSafePublicHttpsUrl('javascript:alert(1)')).toBe(false);
  expect(isSafePublicHttpsUrl('data:image/png;base64,abc')).toBe(false);
  expect(isSafePublicHttpsUrl('ftp://example.com')).toBe(false);
  expect(isSafePublicHttpsUrl('https://user:pass@example.com')).toBe(false);
  expect(isSafePublicHttpsUrl('not a url')).toBe(false);
});

test('rejects localhost, internal suffixes, IPv6, and private/reserved IPv4', () => {
  for (const url of [
    'https://localhost',
    'https://sub.localhost',
    'https://printer.local',
    'https://metadata.internal',
    'https://router.home.arpa',
    'https://127.0.0.1',
    'https://10.0.0.5',
    'https://172.16.0.1',
    'https://172.31.255.254',
    'https://192.168.1.1',
    'https://169.254.169.254',
    'https://100.64.0.1',
    'https://0.0.0.0',
    'https://224.0.0.1',
    'https://2130706433',
    'https://0x7f000001',
    'https://[::1]',
    'https://[fe80::1]',
  ]) {
    expect(isSafePublicHttpsUrl(url), url).toBe(false);
  }
});

test('sanitizeHttpsUrl returns URL when safe and null otherwise', () => {
  expect(sanitizeHttpsUrl('https://cdn.example.com/a.jpg')).toBe('https://cdn.example.com/a.jpg');
  expect(sanitizeHttpsUrl('http://cdn.example.com/a.jpg')).toBeNull();
  expect(sanitizeHttpsUrl('https://127.0.0.1/a.jpg')).toBeNull();
  expect(sanitizeHttpsUrl(null)).toBeNull();
  expect(sanitizeHttpsUrl(undefined)).toBeNull();
});

test('isSafeWebhookUrl allows only Discord and Slack HTTPS webhooks', () => {
  for (const url of [
    'https://discord.com/api/webhooks/123/abc',
    'https://discordapp.com/api/webhooks/123/abc',
    'https://ptb.discord.com/api/webhooks/123/abc',
    'https://canary.discord.com/api/webhooks/123/abc',
    'https://hooks.slack.com/services/T000/B000/XXXX',
  ]) {
    expect(isSafeWebhookUrl(url), url).toBe(true);
  }
  for (const url of [
    'https://example.com/webhook',
    'https://127.0.0.1.nip.io/api/webhooks/1/a',
    'https://discord.com/other',
    'https://hooks.slack.com/other',
    'http://discord.com/api/webhooks/123/abc',
    'http://hooks.slack.com/services/T000/B000/XXXX',
  ]) {
    expect(isSafeWebhookUrl(url), url).toBe(false);
  }
});
