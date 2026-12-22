import { afterEach, expect, test, vi } from 'vitest';
import { moveTo } from '@/components/actions';
import { undoStore } from '@/components/undo-store';

afterEach(() => { vi.unstubAllGlobals(); undoStore.clear(); });

test('a saved move offers Undo and refreshes', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
  const refresh = vi.fn();
  await moveTo('s', 'set', null, '', refresh);
  expect(undoStore.get()).toMatchObject({ seriesId: 's', position: null });
  expect(undoStore.getError()).toBeNull();
  expect(refresh).toHaveBeenCalledTimes(1);
});

test('a failed move says so instead of claiming success, and does not reload the page', async () => {
  const refresh = vi.fn();
  for (const fetch of [async () => new Response('{}', { status: 500 }), async () => { throw new TypeError('offline'); }]) {
    vi.stubGlobal('fetch', vi.fn(fetch));
    await moveTo('s', 'click', 3, 'Chapter 4', refresh);
    expect(undoStore.get()).toBeNull();
    expect(undoStore.getError()).toContain('not saved');
  }
  expect(refresh).not.toHaveBeenCalled();
});
