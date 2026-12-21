import { expect, test } from 'vitest';
import { coverSrc, mangadexCoverUrl } from '@/lib/cover';

const ID = '32d76d19-8a05-4db0-9fc2-e0b0648fe9d0';
const url = `https://uploads.mangadex.org/covers/${ID}/${ID}.png.256.jpg`;

test('MangaDex covers are proxied and round-trip; other covers load directly', () => {
  const src = coverSrc(url);
  expect(src).toMatch(/^\/api\/cover\?p=/);
  expect(mangadexCoverUrl(new URL(src, 'https://a.test').searchParams.get('p'))).toBe(url);
  expect(coverSrc('https://cdn.asurascans.com/x.webp')).toBe('https://cdn.asurascans.com/x.webp');
});

test('the proxy accepts nothing but cover thumbnails', () => {
  for (const p of [null, '', '../x', `${ID}/../../x.256.jpg`, `${ID}/${ID}.png`, 'https://evil.test/x', `${ID}/${ID}.png.256.jpg?x`]) {
    expect(mangadexCoverUrl(p)).toBeNull();
  }
});
