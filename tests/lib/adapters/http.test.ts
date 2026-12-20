import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BlockedError, createPoliteFetch, isChallengePage } from '@/lib/adapters/http';

const challenge = readFileSync('tests/fixtures/asura/challenge.html', 'utf8');
const res = (status: number, body = 'ok') => async () => new Response(body, { status });

test('challenge pages are detected even with HTTP 200', () => {
  expect(isChallengePage(200, '<title>Just a moment...</title>')).toBe(true);
  expect(isChallengePage(200, challenge)).toBe(true);
  expect(isChallengePage(403, 'x')).toBe(true);
});

test('rate limits and outages are errors, not blocks', () => {
  expect(isChallengePage(429, 'x')).toBe(false);
  expect(isChallengePage(503, 'x')).toBe(false);
});

test('normal pages and JSON are not challenges', () => {
  expect(isChallengePage(200, '<html>ok</html>')).toBe(false);
  expect(isChallengePage(200, '{"data":[]}')).toBe(false);
});

test('403 rejects with BlockedError', async () => {
  const get = createPoliteFetch({ fetchImpl: res(403), minGapMs: 0 });
  await expect(get('https://a.test/x')).rejects.toBeInstanceOf(BlockedError);
});

test('200 challenge body rejects with BlockedError', async () => {
  const get = createPoliteFetch({ fetchImpl: res(200, challenge), minGapMs: 0 });
  await expect(get('https://a.test/x')).rejects.toBeInstanceOf(BlockedError);
});

test('500 rejects with a plain error, not BlockedError', async () => {
  const get = createPoliteFetch({ fetchImpl: res(500), minGapMs: 0 });
  const err = await get('https://a.test/x').catch((e) => e);
  expect(err).toBeInstanceOf(Error);
  expect(err).not.toBeInstanceOf(BlockedError);
});

test('requests to the same host are spaced by minGapMs; other hosts are not', async () => {
  const starts: Record<string, number[]> = {};
  const fetchImpl = async (url: string | URL | Request) => {
    const host = new URL(String(url)).host;
    (starts[host] ??= []).push(Date.now());
    return new Response('ok');
  };
  const get = createPoliteFetch({ fetchImpl: fetchImpl as typeof fetch, minGapMs: 150 });
  await Promise.all([get('https://a.test/1'), get('https://a.test/2'), get('https://b.test/1')]);
  expect(starts['a.test'][1] - starts['a.test'][0]).toBeGreaterThanOrEqual(140);
  expect(starts['b.test'][0] - starts['a.test'][0]).toBeLessThan(100);
});

test('at most maxConcurrent requests run at once per host', async () => {
  let active = 0, peak = 0;
  const fetchImpl = async () => {
    active++; peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 30));
    active--;
    return new Response('ok');
  };
  const get = createPoliteFetch({ fetchImpl: fetchImpl as typeof fetch, minGapMs: 0, maxConcurrent: 2 });
  await Promise.all([1, 2, 3, 4, 5].map((i) => get(`https://a.test/${i}`)));
  expect(peak).toBe(2);
});
