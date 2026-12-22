'use client';
import type { ReadAction } from '@/lib/read';
import { apiError } from '@/lib/api-error';
import { undoStore, type Undo } from './undo-store';

/** Rejects with a readable message when the change was not saved. */
export async function postRead(seriesId: string, a: ReadAction): Promise<void> {
  // keepalive: the click also opens the chapter in a new tab; the request must survive that.
  const res = await fetch('/api/read', {
    method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ seriesId, ...a }),
  }).catch(() => null);
  if (!res) throw new Error('No connection. Your reading position was not saved.');
  if (!res.ok) throw new Error(apiError(res, 'Your reading position was not saved. Try again.'));
}

/** Moves the reading position and offers Undo; if saving fails the toast says so. */
export async function moveTo(seriesId: string, action: 'click' | 'set', position: number | null, label: string, refresh: () => void) {
  const a: ReadAction = action === 'click' && position !== null ? { action: 'click', position } : { action: 'set', position };
  const u: Undo = { seriesId, label, position, pending: postRead(seriesId, a) };
  undoStore.show(u);
  // No refresh after a failure: offline, Next turns it into a full reload that would wipe the message.
  await u.pending.then(refresh, (e: Error) => undoStore.fail(e.message, u));
}
