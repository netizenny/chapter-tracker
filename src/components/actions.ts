'use client';
import type { ReadAction } from '@/lib/read';

export function postRead(seriesId: string, a: ReadAction) {
  // keepalive: the click also opens the chapter in a new tab; the request must survive that.
  return fetch('/api/read', {
    method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ seriesId, ...a }),
  });
}
